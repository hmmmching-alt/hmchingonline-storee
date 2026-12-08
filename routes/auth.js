const express = require('express');
const User = require('../models/User');
const { hashPassword, verifyPassword, setLoginCookie, clearLoginCookie, meView } = require('../utils/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const adminEmail = () => (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

// 簡單的登入嘗試限制：同一個 IP + Email 15 分鐘內最多 10 次
const attempts = new Map();
function tooManyAttempts(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  attempts.set(key, list);
  return list.length >= 10;
}
function recordAttempt(key) {
  attempts.set(key, [...(attempts.get(key) || []), Date.now()]);
}

router.post('/register', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const nickname = String(req.body.nickname || '').trim();

    if (!EMAIL_RE.test(email) || email.length > 100) return res.status(400).json({ error: 'Email 格式不正確' });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: '密碼請設定 8～72 個字元' });
    if (!nickname || nickname.length > 20) return res.status(400).json({ error: '暱稱請填 1～20 字' });
    if (await User.exists({ email })) return res.status(400).json({ error: '這個 Email 已經註冊過了' });

    const user = await User.create({
      email,
      passwordHash: hashPassword(password),
      nickname,
      role: email === adminEmail() ? 'admin' : 'user',
    });
    setLoginCookie(res, user);
    res.status(201).json(await meView(user));
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ error: '這個 Email 已經註冊過了' });
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const key = `${req.ip}|${email}`;
    if (tooManyAttempts(key)) return res.status(429).json({ error: '嘗試次數太多，請 15 分鐘後再試' });

    const user = await User.findOne({ email });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordAttempt(key);
      return res.status(400).json({ error: 'Email 或密碼不正確' });
    }
    if (email === adminEmail() && user.role !== 'admin') {
      user.role = 'admin';
      await user.save();
    }
    setLoginCookie(res, user);
    res.json(await meView(user));
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearLoginCookie(res);
  res.json({});
});

router.get('/me', async (req, res, next) => {
  try {
    res.json({ user: req.user ? await meView(req.user) : null });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
