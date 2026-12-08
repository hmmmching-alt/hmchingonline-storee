// 示範資料：直接雙擊開啟網頁（沒有伺服器）時會用到

// 示範賣家（不能登入，只是讓商品有賣家）＋ 管理員測試帳號
const DEMO_USERS = [
  { _id: 'demo-u1', nickname: '小明', createdAt: '2026-09-10T08:00:00Z' },
  { _id: 'demo-u2', nickname: '小美', createdAt: '2026-09-15T08:00:00Z' },
  { _id: 'demo-u3', nickname: '阿傑', createdAt: '2026-10-02T08:00:00Z' },
  { _id: 'demo-u4', nickname: '小宇', createdAt: '2026-10-11T08:00:00Z' },
  { _id: 'demo-u5', nickname: '小雅', createdAt: '2026-10-20T08:00:00Z' },
  { _id: 'demo-u6', nickname: '阿豪', createdAt: '2026-11-01T08:00:00Z' },
  { _id: 'demo-admin', nickname: '管理員', email: 'admin@demo.com', password: 'admin123', role: 'admin', createdAt: '2026-09-01T08:00:00Z' },
];

const DEMO_PRODUCTS = [
  {
    _id: 'demo-1', title: '二手筆記型電腦', category: '3C 電腦', price: 12000, condition: '9成新',
    location: '台北市大安區', seller: 'demo-u1', sellerName: '小明', views: 128, favCount: 12,
    description: '使用約一年，功能正常，外觀有輕微使用痕跡。\n附充電器，可面交試用。',
    images: ['images/p1-a.svg', 'images/p1-b.svg'], createdAt: '2026-12-03T10:00:00Z',
  },
  {
    _id: 'demo-2', title: 'iPhone 13 128G', category: '3C 電腦', price: 15500, condition: '8成新',
    location: '新北市板橋區', seller: 'demo-u2', sellerName: '小美', views: 96, favCount: 9,
    description: '電池健康度 88%，螢幕無刮傷，有貼保護貼。\n附原廠充電線與手機殼。',
    images: ['images/p2-a.svg', 'images/p2-b.svg'], createdAt: '2026-12-03T08:30:00Z',
  },
  {
    _id: 'demo-3', title: '大學用書 微積分', category: '書籍教材', price: 200, condition: '7成新',
    location: '台中市西屯區', seller: 'demo-u3', sellerName: '阿傑', views: 41, favCount: 3,
    description: '上學期使用，內頁有少量螢光筆和筆記。\n可在學校附近面交。',
    images: ['images/p3-a.svg', 'images/p3-b.svg'], createdAt: '2026-12-02T15:00:00Z',
  },
  {
    _id: 'demo-4', title: '機械式鍵盤', category: '3C 電腦', price: 1200, condition: '9成新',
    location: '高雄市左營區', seller: 'demo-u4', sellerName: '小宇', views: 63, favCount: 6,
    description: '青軸，附鍵帽拔取器。\n因為換了新鍵盤所以出售。',
    images: ['images/p4-a.svg', 'images/p4-b.svg'], createdAt: '2026-12-02T09:20:00Z',
  },
  {
    _id: 'demo-5', title: '電風扇', category: '生活家電', price: 350, condition: '8成新',
    location: '桃園市中壢區', seller: 'demo-u5', sellerName: '小雅', views: 27, favCount: 2,
    description: '三段風速，運作正常。\n畢業搬家，需自取。',
    images: ['images/p5-a.svg', 'images/p5-b.svg'], createdAt: '2026-12-01T18:00:00Z',
  },
  {
    _id: 'demo-6', title: '後背包', category: '服飾包包', price: 500, condition: '6成新以下',
    location: '台北市中正區', seller: 'demo-u6', sellerName: '阿豪', views: 19, favCount: 1,
    description: '容量大，可放 15 吋筆電。\n拉鍊正常，底部有些磨損。',
    images: ['images/p6-a.svg', 'images/p6-b.svg'], createdAt: '2026-12-01T12:00:00Z',
  },
];

// 示範評價（讓賣家頁一開始就有星星可以看）
const DEMO_REVIEWS = [
  { _id: 'dr-1', seller: 'demo-u1', reviewer: 'demo-u2', reviewerName: '小美', rating: 5, comment: '面交很順利，東西跟描述一樣！', createdAt: '2026-11-20T10:00:00Z' },
  { _id: 'dr-2', seller: 'demo-u1', reviewer: 'demo-u3', reviewerName: '阿傑', rating: 4, comment: '回覆很快，價格也合理。', createdAt: '2026-11-25T10:00:00Z' },
  { _id: 'dr-3', seller: 'demo-u2', reviewer: 'demo-u4', reviewerName: '小宇', rating: 5, comment: '手機狀況比預期還好，推薦。', createdAt: '2026-11-28T10:00:00Z' },
  { _id: 'dr-4', seller: 'demo-u4', reviewer: 'demo-u1', reviewerName: '小明', rating: 3, comment: '鍵盤有點使用痕跡，但功能正常。', createdAt: '2026-11-30T10:00:00Z' },
];

// 一開始就放一筆檢舉，讓後台頁面有東西可以看
const DEMO_REPORT_SEED = [
  {
    _id: 'demo-report-1', productId: 'demo-4', productTitle: '機械式鍵盤', reporterName: '小美',
    reason: '資訊不實', detail: '（示範資料）照片看起來跟描述的新舊程度不太一樣。',
    status: '待處理', createdAt: '2026-12-03T12:00:00Z',
  },
];
