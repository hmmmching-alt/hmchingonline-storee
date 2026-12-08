// 登入相關工具：密碼雜湊、簽名 cookie、登入檢查 middleware（只用 Node 內建的 crypto，不需額外套件）
const crypto = require('crypto');
const User = require('../models/User');
const Favorite = require('../models/Favorite');

const COOKIE = 'sid';
const MAX_AGE = 7 * 24 * 3600; // 7 天

if (!process.env.SESSION_SECRET) {
  console.warn('提醒：沒有設定 SESSION_SECRET，每次重啟伺服器大家都會被登出。請在 .env 加上這一行。');
}
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

function parseCookies(header = '') {
  const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function setLoginCookie(res, user) {
  const token = signToken({ uid: String(user._id), exp: Math.floor(Date.now() / 1000) + MAX_AGE });
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`);
}

function clearLoginCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

// 每個請求都跑一次：有登入就把使用者放到 req.user
async function attachUser(req, res, next) {
  req.user = null;
  try {
    const payload = verifyToken(parseCookies(req.headers.cookie)[COOKIE]);
    if (payload) req.user = await User.findById(payload.uid);
  } catch (err) {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: '請先登入' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: '請先登入' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: '只有管理員可以使用' });
  next();
}

// 給前端的「目前登入者」資料（不含密碼）
async function meView(user) {
  const favorites = await Favorite.find({ user: user._id }).distinct('product');
  return {
    _id: user._id,
    email: user.email,
    nickname: user.nickname,
    role: user.role,
    favorites,
    following: user.following,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  setLoginCookie,
  clearLoginCookie,
  attachUser,
  requireAuth,
  requireAdmin,
  meView,
};
