# 二手市集（網程期末作業）

## 功能

- 會員：Email + 密碼註冊／登入、個人頁（我的刊登、收藏、追蹤、收到的評價）
- 刊登商品：多張照片、分類、價格、商品狀況、賣家自填大致地點、分享連結
- 搜尋與篩選：關鍵字、分類、價格區間、地區、新舊程度、排序（最新／價格／最多收藏）
- 商品頁：照片切換、賣家資訊、瀏覽數、收藏數
- 收藏商品、追蹤賣家
- 評價：星星 1～5 加留言（同一人對同一賣家只留一則，再送出會更新）
- 檢舉：存進資料庫，管理員在後台看、下架商品、標記已處理
- 站內訊息：買賣雙方傳訊息（沒有即時推播，重新整理才看到新訊息）

## 兩種執行方式

### A. 直接開啟（示範模式，不用安裝）

雙擊 `public/index.html`。資料存在瀏覽器的 localStorage，管理員測試帳號 `admin@demo.com` ／ `admin123`。

### B. 完整版（Express + MongoDB）

**Windows 最快的方式**：先完成下面第 1、2 步（裝 Node.js、在 Atlas 建好資料庫並拿到連線字串），然後雙擊 `start.bat`。第一次它會問你連線字串和 Email，自動幫你建好 `.env`、安裝套件、啟動伺服器並打開瀏覽器。之後每次只要雙擊 `start.bat`。

手動做的步驟：

1. 安裝 [Node.js](https://nodejs.org)（建議 18 以上）
2. 在 MongoDB Atlas 建好免費資料庫，取得連線字串（Network Access 要允許連線，密碼避免特殊符號）
3. 把 `.env.example` 複製成 `.env`，填入 `MONGODB_URI`、`SESSION_SECRET`（隨便一長串英數字）、`ADMIN_EMAIL`
4. 在這個資料夾開終端機：

```
npm install
npm start
```

5. 瀏覽器開 http://localhost:3000（不要雙擊 index.html，那會進示範模式）
6. 用 `ADMIN_EMAIL` 設定的 Email 註冊，就會自動成為管理員，導覽列會出現「管理後台」

## 檔案說明

| 檔案 | 作用 |
| --- | --- |
| `server.js` | Express 入口：連線 MongoDB、掛上各個 API |
| `models/` | 資料表：User、Product、Favorite、Report、Review、Message |
| `routes/` | API：auth、products、users、me、reports、messages |
| `utils/auth.js` | 密碼雜湊（scrypt）、簽名 cookie、登入檢查 |
| `uploads/` | 上傳的照片 |
| `public/` | 前端頁面與 `js/`、`style.css` |
| `public/js/common.js` | 前端共用：伺服器版 API 呼叫、導覽列、登入狀態 |
| `public/js/backend-demo.js` | 示範模式用的假後端（localStorage） |

## API 一覽

- `POST /api/auth/register`、`/login`、`/logout`、`GET /api/auth/me`
- `GET /api/products`（`q`、`category`、`minPrice`、`maxPrice`、`condition`、`region`、`sort`）、`GET /:id`、`POST /`（登入）、`DELETE /:id`（本人或管理員）、`POST /:id/favorite`
- `GET /api/users/:id`、`POST /:id/follow`、`GET|POST /:id/reviews`
- `GET /api/me/favorites`、`/api/me/following`
- `POST /api/reports`、`GET /api/reports/admin`、`POST /api/reports/admin/:id/resolve`（管理員）
- `POST /api/messages`、`GET /api/messages`、`GET /api/messages/thread?with=&product=`

## 之後可以加強

- 照片目前存在伺服器資料夾，部署到 Render 這類會清空檔案的平台時，要改存雲端（如 Cloudinary）
- Google 登入、即時聊天（Socket.io）、降價通知
