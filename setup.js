// 第一次啟動時的設定小幫手：問你兩個問題，自動幫你產生 .env 檔案
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline/promises');

const envPath = path.join(__dirname, '.env');

// 連線字串後面沒有資料庫名稱的話，自動補上 secondhand
function withDb(uri) {
  const m = uri.match(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(\/[^?]*)?(\?.*)?$/);
  if (!m) return uri;
  const db = m[2] && m[2] !== '/' ? m[2] : '/secondhand';
  return m[1] + db + (m[3] || '');
}

async function main() {
  if (fs.existsSync(envPath)) {
    console.log('已經有 .env 設定檔，直接啟動。（想重新設定的話，把 .env 刪掉再執行一次）');
    return;
  }

  const rl = readline.createInterface({ input: process.stdin });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (q) => {
    process.stdout.write(q);
    const { value, done } = await lines.next();
    if (done) throw new Error('沒有收到輸入');
    return value;
  };
  console.log('\n=== 第一次使用：設定資料庫 ===\n');

  let uri = '';
  while (true) {
    uri = (await ask('1) 請貼上 MongoDB Atlas 的連線字串（mongodb+srv://開頭），按 Enter：\n> ')).trim().replace(/^["']|["']$/g, '');
    if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
      console.log('   這看起來不是連線字串，要以 mongodb+srv:// 開頭，再貼一次。\n');
      continue;
    }

    // Atlas 的字串常常帶著 <db_username>、<db_password> 這種要自己換的地方，缺哪個就問哪個
    if (/<db_username>/.test(uri)) {
      const name = (await ask('\n   連線字串裡的 <db_username> 還沒換成帳號。請輸入資料庫帳號名稱（Atlas 的 Database Access 頁面看得到），按 Enter：\n> ')).trim();
      if (!name) continue;
      uri = uri.replace('<db_username>', encodeURIComponent(name));
    }
    if (/<(db_)?password>/.test(uri)) {
      const pw = (await ask('\n   連線字串裡的密碼還沒換。請輸入資料庫密碼，按 Enter：\n> ')).trim();
      if (!pw) continue;
      uri = uri.replace(/<(db_)?password>/, encodeURIComponent(pw));
    }

    if (/[<>]/.test(uri)) {
      console.log('   連線字串裡還有 < > 包起來的地方沒換掉，請重新貼一次。\n');
      continue;
    }
    break;
  }

  let email = '';
  while (true) {
    email = (await ask('\n2) 請輸入你自己的 Email（用這個 Email 註冊會自動成為管理員），按 Enter：\n> ')).trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) break;
    console.log('   Email 格式不正確，再輸入一次。');
  }
  rl.close();

  const content = [
    `MONGODB_URI=${withDb(uri)}`,
    `SESSION_SECRET=${crypto.randomBytes(24).toString('hex')}`,
    `ADMIN_EMAIL=${email}`,
    'PORT=3000',
    '',
  ].join('\n');
  fs.writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
  console.log('\n設定完成，已建立 .env。\n');
}

main().catch((err) => {
  console.error('設定失敗：', err.message);
  process.exit(1);
});
