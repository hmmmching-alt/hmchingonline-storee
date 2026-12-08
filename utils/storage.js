// 圖片儲存：有設定 CLOUDINARY_URL 就上傳到 Cloudinary（上線用），沒有就存在本機 uploads 資料夾（開發用）
// 不需要額外套件，只用 Node 內建的 fetch 與 crypto（需要 Node 18 以上）
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const FOLDER = 'secondhand';

// CLOUDINARY_URL 格式：cloudinary://API_KEY:API_SECRET@CLOUD_NAME
function cloudConfig() {
  const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(process.env.CLOUDINARY_URL || '');
  return m ? { key: m[1], secret: m[2], cloud: m[3] } : null;
}

const sign = (params, secret) =>
  crypto
    .createHash('sha1')
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join('&') + secret
    )
    .digest('hex');

// 存一張圖，回傳可以放進 <img src> 的網址
async function saveImage(file) {
  const cfg = cloudConfig();
  if (!cfg) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const name = crypto.randomUUID() + EXT[file.mimetype];
    await fs.promises.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
    return '/uploads/' + name;
  }
  const public_id = `${FOLDER}/${crypto.randomUUID()}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const body = new FormData();
  body.append('file', new Blob([file.buffer], { type: file.mimetype }), 'upload' + EXT[file.mimetype]);
  body.append('api_key', cfg.key);
  body.append('timestamp', String(timestamp));
  body.append('public_id', public_id);
  body.append('signature', sign({ public_id, timestamp }, cfg.secret));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/image/upload`, { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error('圖片上傳失敗：' + ((data.error && data.error.message) || res.status));
  }
  return data.secure_url;
}

// 刪圖（商品被刪除時），失敗也不影響流程
function removeImages(images = []) {
  const cfg = cloudConfig();
  images.forEach((src) => {
    if (typeof src !== 'string') return;
    if (src.startsWith('/uploads/')) {
      fs.unlink(path.join(UPLOAD_DIR, path.basename(src)), () => {});
    } else if (cfg && src.includes('res.cloudinary.com')) {
      const m = new RegExp(`/(${FOLDER}/[\\w-]+)\\.\\w+$`).exec(src);
      if (!m) return;
      const timestamp = Math.floor(Date.now() / 1000);
      const body = new URLSearchParams({
        public_id: m[1],
        timestamp: String(timestamp),
        api_key: cfg.key,
        signature: sign({ public_id: m[1], timestamp }, cfg.secret),
      });
      fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/image/destroy`, { method: 'POST', body }).catch(() => {});
    }
  });
}

module.exports = { saveImage, removeImages, EXT, UPLOAD_DIR, usingCloud: () => !!cloudConfig() };
