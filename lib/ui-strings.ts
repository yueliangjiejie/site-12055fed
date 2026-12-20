// 全站介面文案的唯一來源：頁首頁尾、排盤工具的標籤、狀態、錯誤、
// 結果標題、聯絡表單。頁面把 uiStringsFor(language) 作為 props
// 傳給客戶端元件；客戶端元件絕不 import lib/site-config。
export type UiStrings = Record<string, string>;

const zhTW: UiStrings = {
  // —— 頁面骨架 ——
  skip: "跳到主要內容",
  navHome: "首頁",
  openMenu: "開啟選單",
  closeMenu: "關閉選單",
  footerBlurb: "免費排盤與合盤，生辰在你的裝置上計算。",
  footerRights: "獨立營運的排盤工具站，與任何命理機構或大師無關。",

  // —— 工具卡 ——
  toolCardTitle: "線上排盤",
  modeBazi: "八字排盤",
  privacyNote: "排盤在你自己的裝置上用曆法算出，不用連上網路，生辰不上傳。",

  // —— 八字排盤 ——
  labelYear: "年",
  labelMonth: "月",
  labelDay: "日",
  phYear: "例如 1990",
  phMonth: "例如 6",
  phDay: "例如 15",
  labelTime: "出生時間",
  phTime: "例如 12:00",
  labelUnknown: "時辰不確定？",
  optUnknownNo: "否，時辰確定",
  optUnknownYes: "是，時辰不確定",
  labelPlace: "出生地",
  phPlace: "可不填，預設台灣（UTC+8）",
  moreOptions: "更多選項",
  hintPlaceShort: "用於真太陽時校正；留空按台灣（UTC+8）計",
  runBazi: "開始排盤",
  beforeRunBazi: "排出的四柱、五行與每柱簡讀會顯示在這裡。",
  groupA: "甲方",
  groupB: "乙方",
  fourPillars: "四柱八字",
  pillarYear: "年柱",
  pillarMonth: "月柱",
  pillarDay: "日柱",
  pillarHour: "時柱",
  zodiacLine: "生肖",
  overviewTitle: "日主簡讀",
  notesTitle: "排盤說明",
  saveChart: "儲存盤面",
  toolFailed: "排盤失敗，請確認欄位後重試。",

  // —— 錯誤（與 lib/bazi.ts 的 error key 一一對應）——
  errYear: "請填寫出生年份",
  errMonth: "請填寫出生月份",
  errDay: "請填寫出生日期",
  errDate: "這個日期不存在，請核對年月日",
  errTime: "請填寫出生時間，格式如 12:00",
  errTimeFormat: "出生時間格式不對，請按「時:分」填寫，如 12:00",
  errPlace: "請填寫出生地（城市名即可）",
  errRange: "年份超出可排範圍（1901–2050）",

  // —— 聯絡表單 ——
  contactTitle: "聯絡我們",
  contactIntro: "排盤問題、畫面問題、建議，寫在這裡，我們讀每一封。",
  contactEmail: "你的電子郵件",
  contactMessage: "想說的話",
  phMessage: "寫清楚遇到的問題或想回報的畫面，我們會盡快回覆。",
  contactSend: "傳送",
  contactSending: "正在傳送…",
  contactOk: "已收到。我們會盡快回覆到你留下的電子郵件信箱。",
  contactErr: "傳送失敗，請稍後再試，或縮短內容再試一次。",
  contactNeedFields: "請填寫電子郵件和想說的話。",
  contactReturnText: "想先親手試一試？免費排一張盤只要生辰，不用註冊。",
  contactReturnLink: "去排盤看四柱",

  // —— 通用 ——
  reset: "重設",
  faqTitle: "常見問題",
  lastUpdated: "最後更新",
  topicAsideTitle: "在這一頁能得到什麼",
  topicAsidePoint1: "排盤在你自己的裝置上用曆法算出，不用連上網路，免註冊、不計次數",
  topicAsidePoint2: "四柱、十神、五行與日主簡讀當場排出，附逐柱說明",
  topicAsidePoint3: "全站免費：單人排盤與雙人合盤都不需要帳號",
  topicClosingTitle: "先把盤排出來，再談結論",
  topicClosingBody: "免費排盤免註冊、不計次數，盤在你自己的裝置上用曆法算出，不用連上網路，結果當場顯示。",
  seePlans: "看免費使用說明",
  planFreeTag: "免費使用，不需要帳號",
  mostPopular: "付費方案",
  comingSoon: "即將開通",
  trustLine: "免費排盤與合盤，生辰在你的裝置上計算。",
  tableNote: "上表內容核對於",
  signinNotConfigured: "登入尚未開通：站方還沒有配置登入服務，免費排盤與合盤照常可用。",
};

export const uiStringsZhTW: UiStrings = zhTW;

export function uiStringsFor(language: string): UiStrings {
  return uiStringsZhTW;
}
