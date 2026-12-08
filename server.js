require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const { attachUser } = require('./utils/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// 上線後前面有主機的反向代理，要信任它才拿得到真實 IP（登入次數限制用）
app.set('trust proxy', 1);
app.disable('x-powered-by');

// 基本安全標頭
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    // 正式環境強制走 HTTPS
    if (req.headers['x-forwarded-proto'] === 'http') return res.redirect(301, 'https://' + req.headers.host + req.originalUrl);
  }
  next();
});

// 健康檢查（主機用來確認服務活著）
app.get('/healthz', (req, res) => res.send('ok'));

// 簡單的全站請求頻率限制：每個 IP 每分鐘最多 300 次 API 請求
const hits = new Map();
setInterval(() => hits.clear(), 60 * 1000).unref();
app.use('/api', (req, res, next) => {
  const n = (hits.get(req.ip) || 0) + 1;
  hits.set(req.ip, n);
  if (n > 300) return res.status(429).json({ error: '操作太頻繁，請稍後再試' });
  next();
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 每個 API 請求先看有沒有登入
app.use('/api', attachUser);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/users', require('./routes/users'));
app.use('/api/me', require('./routes/me'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/messages', require('./routes/messages'));

app.use('/api', (req, res) => res.status(404).json({ error: '找不到這個網址' }));

// 統一錯誤處理
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = {
      LIMIT_FILE_SIZE: '每張照片請小於 5MB',
      LIMIT_FILE_COUNT: '最多上傳 5 張照片',
      LIMIT_UNEXPECTED_FILE: '最多上傳 5 張照片',
    }[err.code] || '照片上傳失敗';
    return res.status(400).json({ error: msg });
  }
  if (err.message && err.message.startsWith('只能上傳')) {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '送出的資料格式不正確' });
  }
  console.error(err);
  res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
});

if (!process.env.MONGODB_URI) {
  console.error('找不到 MONGODB_URI，請複製 .env.example 為 .env 並填入連線字串');
  process.exit(1);
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('MongoDB 已連線');
    if (process.env.NODE_ENV === 'production' && !process.env.CLOUDINARY_URL) {
      console.warn('警告：正式環境沒有設定 CLOUDINARY_URL，照片會存在主機硬碟，重新部署後會消失');
    }
    app.listen(PORT, () => console.log(`伺服器啟動：http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB 連線失敗：', err.message);
    process.exit(1);
  });
