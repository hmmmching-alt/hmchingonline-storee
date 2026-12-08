// 示範模式的「假後端」：所有資料存在這個瀏覽器的 localStorage。
// 函式名稱和回傳格式跟 common.js 裡的 serverBackend 一模一樣，所以頁面程式不用分兩套。

const DB_KEY = 'secondhand-demo-db';

function freshDb() {
  return {
    users: [], session: null, products: [], hidden: [], views: {},
    favs: {}, follows: {}, reports: JSON.parse(JSON.stringify(DEMO_REPORT_SEED)),
    reviews: [], messages: [],
  };
}

function dload() {
  try {
    const d = JSON.parse(localStorage.getItem(DB_KEY));
    if (d) return { ...freshDb(), ...d };
  } catch {}
  return freshDb();
}

function dsave(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    throw new Error('瀏覽器儲存空間不足，請少放幾張照片或刪除舊的刊登');
  }
}

const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hasNum = (v) => v !== '' && v != null && Number.isFinite(Number(v));
const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

const allUsers = (db) => [...DEMO_USERS, ...db.users];
const userById = (db, id) => allUsers(db).find((u) => u._id === id);
const sessionUser = (db) => (db.session ? userById(db, db.session) : null);
const publicUser = (u) => ({ _id: u._id, nickname: u.nickname, createdAt: u.createdAt });

function needLogin(db) {
  const u = sessionUser(db);
  if (!u) throw new Error('請先登入');
  return u;
}

function meView(db, u) {
  return {
    _id: u._id, email: u.email, nickname: u.nickname, role: u.role || 'user',
    favorites: db.favs[u._id] || [], following: db.follows[u._id] || [],
  };
}

// 目前看得到的所有商品（示範商品＋自己刊登的），並算好收藏數、瀏覽數
function productsOf(db) {
  const favLists = Object.values(db.favs);
  return [...db.products, ...DEMO_PRODUCTS]
    .filter((p) => !db.hidden.includes(p._id))
    .map((p) => ({
      ...p,
      views: (p.views || 0) + (db.views[p._id] || 0),
      favCount: (p.favCount || 0) + favLists.filter((a) => a.includes(p._id)).length,
    }));
}

function reviewsOf(db, sellerId) {
  return [...db.reviews, ...DEMO_REVIEWS].filter((r) => r.seller === sellerId).sort(byNewest);
}

const demoBackend = {
  // ----- 會員 -----
  async me() {
    const db = dload();
    const u = sessionUser(db);
    return u ? meView(db, u) : null;
  },

  async register({ email, password, nickname }) {
    const db = dload();
    email = String(email || '').trim().toLowerCase();
    nickname = String(nickname || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email 格式不正確');
    if (String(password || '').length < 8) throw new Error('密碼請設定至少 8 個字元');
    if (!nickname || nickname.length > 20) throw new Error('暱稱請填 1～20 字');
    if (allUsers(db).some((u) => u.email === email)) throw new Error('這個 Email 已經註冊過了');
    const user = { _id: newId('u-'), email, password, nickname, role: 'user', createdAt: new Date().toISOString() };
    db.users.push(user);
    db.session = user._id;
    dsave(db);
    return meView(db, user);
  },

  async login({ email, password }) {
    const db = dload();
    email = String(email || '').trim().toLowerCase();
    const user = allUsers(db).find((u) => u.email === email && u.password === password);
    if (!user) throw new Error('Email 或密碼不正確');
    db.session = user._id;
    dsave(db);
    return meView(db, user);
  },

  async logout() {
    const db = dload();
    db.session = null;
    dsave(db);
    return {};
  },

  // ----- 商品 -----
  async listProducts(o = {}) {
    const db = dload();
    const q = String(o.q || '').trim().toLowerCase();
    const region = String(o.region || '').trim();
    let items = productsOf(db).filter(
      (p) =>
        (!o.category || p.category === o.category) &&
        (!o.condition || p.condition === o.condition) &&
        (!region || p.location.includes(region)) &&
        (!q || p.title.toLowerCase().includes(q)) &&
        (!hasNum(o.minPrice) || p.price >= Number(o.minPrice)) &&
        (!hasNum(o.maxPrice) || p.price <= Number(o.maxPrice))
    );
    const sorts = {
      priceAsc: (a, b) => a.price - b.price || byNewest(a, b),
      priceDesc: (a, b) => b.price - a.price || byNewest(a, b),
      popular: (a, b) => b.favCount - a.favCount || b.views - a.views || byNewest(a, b),
    };
    return items.sort(sorts[o.sort] || byNewest);
  },

  async getProduct(id) {
    const db = dload();
    const p = productsOf(db).find((x) => x._id === id);
    if (!p) throw new Error('找不到這個商品');
    db.views[id] = (db.views[id] || 0) + 1;
    dsave(db);
    return { ...p, views: p.views + 1 };
  },

  async createProduct(form, files) {
    const db = dload();
    const u = needLogin(db);
    const f = new FormData(form);
    const price = Number(f.get('price'));
    if (!Number.isInteger(price) || price < 0) throw new Error('價格請填整數');
    const images = [];
    for (const file of files) images.push(await fileToDataUrl(file));
    const product = {
      _id: newId('p-'),
      title: String(f.get('title')).trim(),
      category: f.get('category'),
      price,
      condition: f.get('condition'),
      location: String(f.get('location')).trim(),
      description: String(f.get('description') || '').trim(),
      seller: u._id,
      sellerName: u.nickname,
      images,
      views: 0,
      favCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.products.unshift(product);
    dsave(db);
    return { id: product._id };
  },

  async deleteProduct(id) {
    const db = dload();
    const u = needLogin(db);
    const p = productsOf(db).find((x) => x._id === id);
    if (!p) throw new Error('找不到這個商品');
    if (p.seller !== u._id && u.role !== 'admin') throw new Error('你沒有權限刪除這個商品');
    if (db.products.some((x) => x._id === id)) db.products = db.products.filter((x) => x._id !== id);
    else db.hidden.push(id);
    dsave(db);
    return {};
  },

  // ----- 收藏／追蹤 -----
  async toggleFavorite(id) {
    const db = dload();
    const u = needLogin(db);
    if (!productsOf(db).some((p) => p._id === id)) throw new Error('找不到這個商品');
    const list = db.favs[u._id] || [];
    const favorited = !list.includes(id);
    db.favs[u._id] = favorited ? [...list, id] : list.filter((x) => x !== id);
    dsave(db);
    return { favorited, favCount: productsOf(db).find((p) => p._id === id).favCount };
  },

  async toggleFollow(targetId) {
    const db = dload();
    const u = needLogin(db);
    if (targetId === u._id) throw new Error('不能追蹤自己');
    if (!userById(db, targetId)) throw new Error('找不到這位使用者');
    const list = db.follows[u._id] || [];
    const following = !list.includes(targetId);
    db.follows[u._id] = following ? [...list, targetId] : list.filter((x) => x !== targetId);
    dsave(db);
    return { following };
  },

  async myFavorites() {
    const db = dload();
    const u = needLogin(db);
    const ids = db.favs[u._id] || [];
    return productsOf(db).filter((p) => ids.includes(p._id));
  },

  async myFollowing() {
    const db = dload();
    const u = needLogin(db);
    return (db.follows[u._id] || []).map((id) => userById(db, id)).filter(Boolean).map(publicUser);
  },

  // ----- 個人頁／評價 -----
  async getUser(id) {
    const db = dload();
    const user = userById(db, id);
    if (!user) throw new Error('找不到這位使用者');
    const reviews = reviewsOf(db, id);
    const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
    return {
      user: publicUser(user),
      products: productsOf(db).filter((p) => p.seller === id).sort(byNewest),
      followerCount: Object.values(db.follows).filter((a) => a.includes(id)).length,
      ratingAvg: Math.round(avg * 10) / 10,
      reviewCount: reviews.length,
    };
  },

  async listReviews(id) {
    return reviewsOf(dload(), id);
  },

  async addReview(sellerId, { rating, comment }) {
    const db = dload();
    const u = needLogin(db);
    if (sellerId === u._id) throw new Error('不能評價自己');
    if (!userById(db, sellerId)) throw new Error('找不到這位使用者');
    rating = Number(rating);
    comment = String(comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('請選 1～5 顆星');
    if (comment.length > 200) throw new Error('留言最多 200 字');
    db.reviews = db.reviews.filter((r) => !(r.seller === sellerId && r.reviewer === u._id));
    db.reviews.push({
      _id: newId('r-'), seller: sellerId, reviewer: u._id, reviewerName: u.nickname,
      rating, comment, createdAt: new Date().toISOString(),
    });
    dsave(db);
    return {};
  },

  // ----- 檢舉／後台 -----
  async createReport({ productId, reason, detail }) {
    const db = dload();
    const u = needLogin(db);
    const p = productsOf(db).find((x) => x._id === productId);
    if (!p) throw new Error('找不到這個商品');
    if (!['疑似詐騙', '違規商品', '資訊不實', '其他'].includes(reason)) throw new Error('請選擇檢舉原因');
    db.reports.push({
      _id: newId('rep-'), productId, productTitle: p.title, reporterName: u.nickname, reason,
      detail: String(detail || '').trim().slice(0, 500), status: '待處理', createdAt: new Date().toISOString(),
    });
    dsave(db);
    return {};
  },

  async listReports() {
    const db = dload();
    const u = needLogin(db);
    if (u.role !== 'admin') throw new Error('只有管理員可以使用');
    const alive = new Set(productsOf(db).map((p) => p._id));
    return [...db.reports]
      .sort((a, b) => (a.status === b.status ? byNewest(a, b) : a.status === '待處理' ? -1 : 1))
      .map((r) => ({ ...r, productExists: alive.has(r.productId) }));
  },

  async resolveReport(id) {
    const db = dload();
    const u = needLogin(db);
    if (u.role !== 'admin') throw new Error('只有管理員可以使用');
    const r = db.reports.find((x) => x._id === id);
    if (!r) throw new Error('找不到這筆檢舉');
    r.status = '已處理';
    dsave(db);
    return {};
  },

  // ----- 站內訊息（沒有即時推播，重新整理才看得到新訊息；示範賣家不會回覆）-----
  async sendMessage({ to, product, text }) {
    const db = dload();
    const u = needLogin(db);
    text = String(text || '').trim();
    if (to === u._id) throw new Error('不能傳訊息給自己');
    if (!userById(db, to)) throw new Error('找不到收件人');
    if (!text || text.length > 500) throw new Error('訊息請填 1～500 字');
    db.messages.push({
      _id: newId('m-'), from: u._id, to, product: product || null, text, read: false, createdAt: new Date().toISOString(),
    });
    dsave(db);
    return {};
  },

  async conversations() {
    const db = dload();
    const u = needLogin(db);
    const products = productsOf(db);
    const map = new Map();
    [...db.messages].sort(byNewest).forEach((m) => {
      if (m.from !== u._id && m.to !== u._id) return;
      const other = m.from === u._id ? m.to : m.from;
      const key = `${other}|${m.product || ''}`;
      if (!map.has(key)) map.set(key, { other, product: m.product, lastText: m.text, lastAt: m.createdAt, unread: 0 });
      if (m.to === u._id && !m.read) map.get(key).unread += 1;
    });
    return [...map.values()].map((c) => {
      const p = c.product ? products.find((x) => x._id === c.product) : null;
      const o = userById(db, c.other);
      return {
        other: { _id: c.other, nickname: o ? o.nickname : '（已刪除的使用者）' },
        product: c.product ? { _id: c.product, title: p ? p.title : '（已下架的商品）' } : null,
        lastText: c.lastText, lastAt: c.lastAt, unread: c.unread,
      };
    });
  },

  async thread(withId, productId) {
    const db = dload();
    const u = needLogin(db);
    const other = userById(db, withId);
    if (!other) throw new Error('找不到這位使用者');
    const pid = productId || null;
    const mine = db.messages.filter(
      (m) => (m.product || null) === pid && ((m.from === u._id && m.to === withId) || (m.from === withId && m.to === u._id))
    );
    mine.forEach((m) => { if (m.to === u._id) m.read = true; });
    dsave(db);
    const p = pid ? productsOf(db).find((x) => x._id === pid) : null;
    return {
      with: publicUser(other),
      product: pid ? { _id: pid, title: p ? p.title : '（已下架的商品）' } : null,
      messages: mine.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    };
  },
};
