// /api/pay/*：会员购买与账单入口（Waffo Pancake MoR；预览用 test key，生产用 live key）。
// plan 匿名可读；checkout 跳转 Waffo 托管收银台；return 核单后回价格页；
// webhook 验签（失败 401）后按买家邮箱落 orders 表并授予/撤销会员；portal 跳转账单管理。
import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { json, readSession, ensureUser } from "./util.mjs";

function waffo(env) {
  return new WaffoPancake({ merchantId: env.PAYMENT_MERCHANT_ID, privateKey: env.PAYMENT_PRIVATE_KEY });
}

function redirect(location) {
  return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
}

function paymentReady(env) {
  return Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY && env.WAFFO_PRODUCT_ID_MEMBER);
}

async function isMember(env, userId) {
  const row = await env.DB.prepare("SELECT 1 AS ok FROM orders WHERE user_id = ? AND status = 'paid' LIMIT 1").bind(userId).first();
  return Boolean(row);
}

async function reportsLeft(env, userId) {
  const month = new Date().toISOString().slice(0, 7);
  const used = (await env.DB.prepare("SELECT reports_used FROM usage_counters WHERE user_id = ? AND month = ?").bind(userId, month).first())?.reports_used ?? 0;
  const monthly = (await env.DB.prepare("SELECT monthly_reports FROM plans WHERE plan_id = 'member'").first())?.monthly_reports ?? 60;
  return Math.max(0, monthly - used);
}

// GET /api/pay/plan：匿名 200 返回 free 档限额与价格；会员会话返回 member 档与本月剩余次数。
async function payPlan(request, env) {
  // readSession 总是返回 { user, tier }：未登录时 user 为 null，这里据此按免费档回答。
  const { user } = await readSession(env, request);
  const plan = await env.DB.prepare("SELECT price_first_month_usd, price_monthly_usd, monthly_reports FROM plans WHERE plan_id = 'member'").first();
  const member = Boolean(user && (await isMember(env, user.id)));
  return json({
    tier: member ? "member" : "free",
    monthly_reports: member ? plan?.monthly_reports ?? 0 : 0,
    reports_remaining: member ? await reportsLeft(env, user.id) : 0,
    price: {
      first_month_usd: plan?.price_first_month_usd ?? 4.9,
      recurring_monthly_usd: plan?.price_monthly_usd ?? 8.9,
    },
  });
}

// GET /api/pay/checkout：未登录且登录入口已连接 → 先回登录；登录未连接或已登录 → 直接开收银台。
async function payCheckout(request, env, url) {
  if (!paymentReady(env)) return json({ error: "payment_not_connected" }, 503);
  if (url.searchParams.get("plan") !== "member") return json({ error: "unknown_plan" }, 404);
  const { user } = await readSession(env, request);
  const successUrl = `${url.origin}/api/pay/return`;
  if (!user) {
    if (env.GOOGLE_CLIENT_ID) {
      return redirect(`${url.origin}/api/auth/google/start?to=${encodeURIComponent("/api/pay/checkout?plan=member")}`);
    }
    // 登录入口未连接：开匿名收银台照常卖，买家邮箱由 Waffo 托管结账收集，webhook 落库授予会员。
    const made = await waffo(env).checkout.createSession({
      productId: env.WAFFO_PRODUCT_ID_MEMBER,
      currency: "USD",
      successUrl,
    });
    return redirect(made.checkoutUrl);
  }
  const made = await waffo(env).checkout.createSession({
    productId: env.WAFFO_PRODUCT_ID_MEMBER,
    currency: "USD",
    buyerIdentity: user.id,
    buyerEmail: user.email,
    successUrl,
  });
  return redirect(made.checkoutUrl);
}

// GET /api/pay/return：Waffo 成功回跳。订单授予一律以 webhook 验签落库为准；
// 这里只核订单参数形与是否已落库（伪造 order 参数不授予任何东西），随后回价格页。
async function payReturn(request, env, url) {
  const order = (url.searchParams.get("order") ?? "").trim();
  if (!/^ord_/i.test(order)) return json({ error: "invalid_order" }, 400);
  const row = await env.DB.prepare("SELECT status FROM orders WHERE order_id = ?").bind(order).first();
  if (!row) console.warn(`pay-return: order not recorded yet: ${order}`);
  return redirect(`${url.origin}/pricing/`);
}

// POST /api/pay/webhook：Waffo 回调。签名不符 401；order.completed/paid 授予会员；
// 取消/欠费/退款撤销。未知事件一律 200，不阻塞重投。
async function payWebhook(request, env) {
  const raw = await request.text();
  const signature = request.headers.get("x-waffo-signature") ?? "";
  try {
    verifyWebhook(raw, signature);
  } catch {
    return json({ error: "invalid_signature" }, 401);
  }
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_payload" }, 400);
  }
  const type = String(event?.type ?? event?.eventType ?? "");
  const data = event?.data ?? event ?? {};
  const email = String(data?.buyer?.email ?? data?.buyerEmail ?? data?.customer?.email ?? "").trim().toLowerCase();
  const orderId = String(data?.id ?? data?.orderId ?? data?.order?.id ?? "");
  const tier = String(data?.productMetadata?.shipsite_tier_id ?? "member");
  const rawAmount = data?.amountBreakdown?.subtotal ?? data?.subtotal ?? data?.planPrice?.subtotal ?? data?.totalAmount ?? data?.amount ?? 0;
  const amount = Number(rawAmount) || 0;

  if (type === "order.completed" || type === "order.paid") {
    if (email && orderId) {
      const user = await ensureUser(env, email);
      const existing = await env.DB.prepare("SELECT order_id FROM orders WHERE order_id = ?").bind(orderId).first();
      if (existing) {
        await env.DB.prepare("UPDATE orders SET user_id = ?, plan_id = ?, amount_usd = ?, status = 'paid' WHERE order_id = ?").bind(user.id, tier, amount, orderId).run();
      } else {
        await env.DB.prepare("INSERT INTO orders (order_id, user_id, plan_id, amount_usd, status, created_at) VALUES (?, ?, ?, ?, 'paid', ?)").bind(orderId, user.id, tier, amount, Date.now()).run();
      }
    }
    return json({ ok: true });
  }
  if (type === "subscription.uncanceled") {
    if (email) {
      const user = await ensureUser(env, email);
      await env.DB.prepare("UPDATE orders SET status = 'paid' WHERE user_id = ? AND status IN ('canceled','canceling')").bind(user.id).run();
    }
    return json({ ok: true });
  }
  if (type === "subscription.canceled" || type === "subscription.cancelled" || type === "subscription.past_due" || type === "refund.succeeded") {
    if (email) {
      const user = await ensureUser(env, email);
      const status = type.startsWith("refund") ? "refunded" : type === "subscription.past_due" ? "past_due" : "canceled";
      await env.DB.prepare("UPDATE orders SET status = ? WHERE user_id = ? AND status = 'paid'").bind(status, user.id).run();
    }
    return json({ ok: true });
  }
  console.warn(`pay-webhook: unhandled event type ${type}`);
  return json({ ok: true });
}

// GET /api/pay/portal：无已知买家会话 404 不出入口；有会话跳 Waffo 客户账单管理。
async function payPortal(request, env, url) {
  if (!env.PAYMENT_MERCHANT_ID || !env.PAYMENT_PRIVATE_KEY || !env.WAFFO_STORE_ID) {
    return json({ error: "payment_not_connected" }, 503);
  }
  const { user } = await readSession(env, request);
  if (!user) return json({ error: "no_buyer_session" }, 404);
  const made = await waffo(env).auth.createCustomerPortalLink({ storeId: env.WAFFO_STORE_ID, buyerIdentity: user.id });
  return redirect(made.portalUrl ?? made.url);
}

export async function handlePay(request, env, path) {
  const url = new URL(request.url);
  switch (path) {
    case "/api/pay/plan":
      return payPlan(request, env);
    case "/api/pay/checkout":
      return payCheckout(request, env, url);
    case "/api/pay/return":
      return payReturn(request, env, url);
    case "/api/pay/webhook":
      return payWebhook(request, env);
    case "/api/pay/portal":
      return payPortal(request, env, url);
    default:
      return json({ error: "not_found" }, 404);
  }
}
