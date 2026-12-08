# 上線教學（Render + MongoDB Atlas + Cloudinary + GitHub）

全部都有免費方案，但免費條件可能會變，申請時以官網為準。密碼一律自己輸入，不要貼給任何人。

## 步驟 1：Cloudinary（存商品照片）
1. 到 cloudinary.com 註冊免費帳號。
2. 進 Dashboard → **API Keys**，複製 **API environment variable**，長這樣：
   `cloudinary://123456789:abcdef...@你的名字`
   這整串就是 `CLOUDINARY_URL`（含 secret，不要公開）。

## 步驟 2：放到 GitHub
1. 到 github.com 註冊並建立一個新的 repository（建議選 Private）。
2. 把專案資料夾上傳（`.gitignore` 已經排除 `.env` 和 `node_modules`，所以密碼不會被傳上去）。
   - 不熟 git：repo 頁面按 **uploading an existing file**，把整個資料夾內容拖進去。
   - 熟 git：`git init` → `git add .` → `git commit -m "init"` → `git remote add origin ...` → `git push -u origin main`

## 步驟 3：Atlas 開放主機連線
Atlas → **Network Access** → Add IP Address → **Allow access from anywhere (0.0.0.0/0)**。
（主機的 IP 不固定，所以要這樣設。資料庫密碼要夠強。）

## 步驟 4：Render 部署
1. 到 render.com 用 GitHub 登入。
2. **New → Blueprint**，選剛剛的 repo（會讀 `render.yaml`）。
3. 它會要你填：
   - `MONGODB_URI`：你的 Atlas 連線字串（記得換成真密碼，結尾有 `/secondhand`）
   - `ADMIN_EMAIL`：你的管理員 Email
   - `CLOUDINARY_URL`：步驟 1 那一串
   （`SESSION_SECRET` 會自動產生。）
4. 按 Apply，等幾分鐘，會得到 `https://xxx.onrender.com`，打開就是你的網站。
5. 用 `ADMIN_EMAIL` 的信箱註冊，就是管理員。

## 之後怎麼更新
改好程式 → push 到 GitHub → Render 自動重新部署（約 1～3 分鐘）。資料庫和照片都在雲端，不會被覆蓋。

## 注意事項
- 免費方案閒置一段時間會休眠，第一次打開要等約 30 秒。展示前先開一次。
- Atlas 免費版沒有自動備份，重要資料請定期匯出。
- 想用自己的網域：Render → Settings → Custom Domains。
