// 一次性设置脚本：在 Waffo（站长的 MoR 账户）建店铺与「会员」订阅产品。
// 预览用 PAYMENT_TEST_* 密钥跑（test 环境），生产用 live 密钥跑。
// 密钥只经环境变量注入（WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY），不落盘、不进命令行。
// 幂等策略：SDK 不提供店铺列表，店铺按固定名只建一次（重复运行会报「同名已存在」）；
// 产品建完把 id 记进 wrangler.toml 的 WAFFO_PRODUCT_ID_MEMBER。
import { WaffoPancake } from "@waffo/pancake-ts";

const merchantId = process.env.WAFFO_MERCHANT_ID ?? "";
const privateKey = process.env.WAFFO_PRIVATE_KEY ?? "";
if (!merchantId || !privateKey) {
  console.error("SETUP_MISSING_KEYS");
  process.exit(1);
}
const client = new WaffoPancake({ merchantId, privateKey });

const PROJECT_ID = process.env.WAFFO_PROJECT_ID ?? "prj_784abaf6-6a6";
const STORE_NAME = `八字算命（site-12055fed）`;
const PRODUCT_NAME = "八字算命会员 · 每月60次云端点题报告";

const out = {};

// 1) 店铺
let store;
try {
  const made = await client.stores.create({ name: STORE_NAME });
  store = made.store;
  out.storeCreated = true;
} catch (error) {
  console.error("SETUP_STORE_CREATE_FAILED " + String(error?.message ?? error).slice(0, 300));
  process.exit(1);
}
const storeId = store?.shortId ?? store?.id;
if (!storeId) {
  console.error("SETUP_STORE_NO_ID " + JSON.stringify(store ?? {}).slice(0, 300));
  process.exit(1);
}
out.storeId = storeId;

// 2) 会员订阅产品：首月 $4.9（30 天 trial），次月起 $8.9/月；metadata 打项目与档位标签。
const made = await client.subscriptionProducts.create({
  storeId,
  name: PRODUCT_NAME,
  billingPeriod: "monthly",
  prices: { USD: { amount: "8.90", taxCategory: "saas", trialAmount: "4.90" } },
  metadata: {
    shipsite_project_id: PROJECT_ID,
    shipsite_tier_id: "member",
    trialDays: 30,
  },
});
const product = made.product;
out.productId = product?.shortId ?? product?.id;
if (!out.productId) {
  console.error("SETUP_PRODUCT_FAILED " + JSON.stringify(product ?? made).slice(0, 400));
  process.exit(1);
}

// 3) 发布（test 环境失败不致命，只记录）。
try {
  await client.subscriptionProducts.publish({ id: out.productId });
  out.published = true;
} catch (error) {
  out.publishNote = String(error?.message ?? error).slice(0, 200);
}

console.log("SETUP_OK " + JSON.stringify(out));
