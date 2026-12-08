// 共用小工具：每個頁面都會載入（載入順序：data.js → backend-demo.js → common.js → 該頁的 js）
// 兩種模式：
//   1. 示範模式：直接雙擊 index.html 開啟（網址是 file://），資料存在這個瀏覽器的 localStorage
//   2. 伺服器模式：用 npm start 開啟（網址是 http://localhost:3000），資料存在 MongoDB

const DEMO = location.protocol === 'file:';

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatPrice(n) {
  return 'NT$ ' + Number(n).toLocaleString('en-US');
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('zh-TW');
}

function formatDateTime(d) {
  return new Date(d).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

function stars(n) {
  const full = Math.round(n);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '發生錯誤，請稍後再試');
  return data;
}

// 把使用者選的照片縮小成 JPEG 資料網址（示範模式存進 localStorage 用）
function fileToDataUrl(file, max = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => reject(new Error('照片讀取失敗，請換一張'));
    img.src = url;
  });
}

// ---------- 伺服器模式：呼叫 Express API ----------
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const post = (url, body) => api(url, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body || {}) });
const enc = encodeURIComponent;

const serverBackend = {
  async me() { return (await api('/api/auth/me')).user; },
  register: (d) => post('/api/auth/register', d),
  login: (d) => post('/api/auth/login', d),
  logout: () => post('/api/auth/logout'),

  listProducts(o = {}) {
    const p = new URLSearchParams();
    Object.entries(o).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
    return api('/api/products?' + p);
  },
  getProduct: (id) => api('/api/products/' + enc(id)),
  createProduct: (form) => api('/api/products', { method: 'POST', body: new FormData(form) }),
  deleteProduct: (id) => api('/api/products/' + enc(id), { method: 'DELETE' }),

  toggleFavorite: (id) => post(`/api/products/${enc(id)}/favorite`),
  toggleFollow: (uid) => post(`/api/users/${enc(uid)}/follow`),
  myFavorites: () => api('/api/me/favorites'),
  myFollowing: () => api('/api/me/following'),

  getUser: (id) => api('/api/users/' + enc(id)),
  listReviews: (id) => api(`/api/users/${enc(id)}/reviews`),
  addReview: (id, d) => post(`/api/users/${enc(id)}/reviews`, d),

  createReport: (d) => post('/api/reports', d),
  listReports: () => api('/api/reports/admin'),
  resolveReport: (id) => post(`/api/reports/admin/${enc(id)}/resolve`),

  sendMessage: (d) => post('/api/messages', d),
  conversations: () => api('/api/messages'),
  thread: (withId, productId) =>
    api(`/api/messages/thread?with=${enc(withId)}${productId ? '&product=' + enc(productId) : ''}`),
};

// 所有頁面都呼叫 backend.xxx()，不用管現在是哪種模式
const backend = DEMO ? demoBackend : serverBackend;

// ---------- 登入狀態與導覽列 ----------
let mePromise = null;
function getMe(force = false) {
  if (!mePromise || force) mePromise = backend.me().catch(() => null);
  return mePromise;
}

function goLogin() {
  const here = location.pathname.split('/').pop() + location.search;
  location.href = 'login.html?next=' + encodeURIComponent(here);
}

async function renderNav() {
  const nav = document.getElementById('navLinks');
  if (!nav) return;
  const me = await getMe();
  nav.innerHTML = me
    ? `${me.role === 'admin' ? '<a href="admin.html">管理後台</a>' : ''}
       <a href="messages.html">訊息</a>
       <a href="profile.html">${escapeHtml(me.nickname)}</a>
       <a href="#" id="logoutLink">登出</a>
       <a href="sell.html">刊登商品</a>`
    : `<a href="login.html">登入</a>
       <a href="register.html">註冊</a>
       <a href="sell.html">刊登商品</a>`;
  const logout = document.getElementById('logoutLink');
  if (logout) {
    logout.addEventListener('click', async (e) => {
      e.preventDefault();
      await backend.logout();
      location.href = 'index.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  if (!DEMO) return;
  const main = document.querySelector('main');
  if (!main) return;
  const note = document.createElement('div');
  note.className = 'demo-note';
  note.textContent = '示範模式：資料只存在這台電腦的瀏覽器裡，換電腦或清除瀏覽資料就會消失。請不要使用真實密碼。';
  main.prepend(note);
});

// 商品卡片（首頁、個人頁共用）
function productCard(p) {
  return `
    <a href="product.html?id=${encodeURIComponent(p._id)}" class="product-card">
      <img src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.title)}">
      <div class="product-info">
        <h3 class="product-title">${escapeHtml(p.title)}</h3>
        <p class="product-price">${formatPrice(p.price)}</p>
        <p class="product-meta">${escapeHtml(p.location)} ・ ${escapeHtml(p.condition)} ・ ♡${p.favCount || 0}</p>
      </div>
    </a>`;
}
