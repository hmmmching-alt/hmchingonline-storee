// 登入頁與註冊頁共用
const form = document.getElementById('authForm');
const errorEl = document.getElementById('formError');
const submitBtn = document.getElementById('submitBtn');
const isRegister = form.dataset.mode === 'register';

// 登入後要回到哪一頁（只接受站內的 .html 頁面，避免被導去別的網站）
const next = new URLSearchParams(location.search).get('next') || '';
const safeNext = /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? next : 'index.html';

// 返回連結：從商品頁來的就回商品頁；切換登入/註冊也帶著原本要去的頁面
const backLink = document.getElementById('backLink');
if (safeNext !== 'index.html') {
  backLink.href = safeNext;
  backLink.textContent = safeNext.startsWith('product.html') ? '← 返回商品頁面' : '← 返回上一頁';
  const sw = document.getElementById('switchLink');
  if (sw) sw.href += '?next=' + encodeURIComponent(safeNext);
}

if (DEMO && document.getElementById('demoHint')) document.getElementById('demoHint').hidden = false;

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
  submitBtn.disabled = true;
  const label = submitBtn.textContent;
  submitBtn.textContent = '處理中…';
  const data = Object.fromEntries(new FormData(form));
  if (isRegister) {
    if (data.password !== data.password2) {
      errorEl.textContent = '兩次輸入的密碼不一樣';
      submitBtn.disabled = false;
      submitBtn.textContent = label;
      return;
    }
    delete data.password2;
  }
  try {
    await (isRegister ? backend.register(data) : backend.login(data));
    location.href = safeNext;
  } catch (err) {
    errorEl.textContent = err.message;
    submitBtn.disabled = false;
    submitBtn.textContent = label;
  }
});
