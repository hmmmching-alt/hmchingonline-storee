const app = document.getElementById('app');
const id = new URLSearchParams(location.search).get('id');

let product = null;
let me = null;

const same = (a, b) => String(a) === String(b);
const isOwner = () => me && same(me._id, product.seller);
const canDelete = () => me && (isOwner() || me.role === 'admin');

function render(p, reviews) {
  document.title = `${p.title} - 二手市集`;
  const owner = isOwner();
  const favorited = me && me.favorites.some((x) => same(x, p._id));
  const following = me && me.following.some((x) => same(x, p.seller));

  app.innerHTML = `
    <section class="detail">
      <div class="detail-img">
        <img id="mainImg" src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.title)}">
        <div class="thumbs">
          ${p.images.map((src, i) => `<img src="${escapeHtml(src)}" alt="縮圖 ${i + 1}">`).join('')}
        </div>
      </div>
      <div class="detail-info">
        <span class="tag">${escapeHtml(p.category)}</span>
        <h1 class="detail-title">${escapeHtml(p.title)}</h1>
        <p class="detail-price">${formatPrice(p.price)}</p>
        <p class="meta-views">👀 ${p.views} 次瀏覽 ・ ♡ <span id="favCount">${p.favCount || 0}</span> 人收藏</p>
        <ul class="detail-list">
          <li><span>商品狀況</span>${escapeHtml(p.condition)}</li>
          <li><span>分類</span>${escapeHtml(p.category)}</li>
          <li><span>大致地點</span>${escapeHtml(p.location)}</li>
          <li><span>賣家</span><a href="profile.html?id=${encodeURIComponent(p.seller)}">${escapeHtml(p.sellerName)}</a></li>
          <li><span>刊登時間</span>${escapeHtml(formatDate(p.createdAt))}</li>
        </ul>
        <div class="detail-actions">
          ${owner ? '' : '<button class="btn" id="contactBtn">聯絡賣家</button>'}
          <button class="btn btn-outline ${favorited ? 'fav-on' : ''}" id="favBtn">${favorited ? '♥ 已收藏' : '♡ 收藏'}</button>
          <button class="btn btn-outline" id="shareBtn">🔗 分享連結</button>
          ${owner ? '' : '<button class="btn btn-outline" id="reportBtn">🚩 檢舉</button>'}
          ${canDelete() ? `<button class="btn btn-danger" id="deleteBtn">${owner ? '刪除商品' : '下架商品（管理員）'}</button>` : ''}
        </div>
      </div>
    </section>

    <section class="description">
      <h2>商品描述</h2>
      <p>${p.description ? escapeHtml(p.description).replace(/\n/g, '<br>') : '賣家沒有填寫描述'}</p>
    </section>

    <section class="seller">
      <h2>賣家資訊</h2>
      <div class="seller-row">
        <div class="avatar">${escapeHtml(p.sellerName.charAt(0))}</div>
        <div>
          <a class="name" href="profile.html?id=${encodeURIComponent(p.seller)}">${escapeHtml(p.sellerName)}</a>
          <p class="seller-meta">大致地點：${escapeHtml(p.location)}</p>
        </div>
        ${owner ? '' : `<button class="btn btn-outline btn-small ${following ? 'fav-on' : ''}" id="followBtn">${following ? '✓ 已追蹤' : '＋ 追蹤賣家'}</button>`}
      </div>
    </section>

    <section class="block" id="reviews"></section>`;

  renderReviews(reviews);

  const mainImg = document.getElementById('mainImg');
  document.querySelectorAll('.thumbs img').forEach((t) => t.addEventListener('click', () => (mainImg.src = t.src)));

  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  on('shareBtn', share);
  on('favBtn', toggleFavorite);
  on('followBtn', toggleFollow);
  on('contactBtn', () => {
    if (!me) return goLogin();
    location.href = `messages.html?to=${encodeURIComponent(p.seller)}&product=${encodeURIComponent(p._id)}`;
  });
  on('reportBtn', () => {
    if (!me) return goLogin();
    document.getElementById('reportDialog').showModal();
  });
  on('deleteBtn', deleteProduct);
}

function renderReviews(reviews) {
  const box = document.getElementById('reviews');
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const owner = isOwner();

  let form = '';
  if (owner) {
    form = '';
  } else if (!me) {
    form = '<p class="muted review-form">登入後可以為這位賣家留下評價。 <a href="#" id="reviewLogin" style="color:var(--main-dark);font-weight:700">前往登入</a></p>';
  } else {
    form = `
      <form class="review-form" id="reviewForm">
        <div class="row-2">
          <div class="field">
            <label for="rating">給賣家幾顆星</label>
            <select id="rating">
              <option value="5">★★★★★ 非常好</option>
              <option value="4">★★★★☆ 很好</option>
              <option value="3">★★★☆☆ 普通</option>
              <option value="2">★★☆☆☆ 不太好</option>
              <option value="1">★☆☆☆☆ 很差</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="comment">留言（選填）</label>
          <textarea id="comment" maxlength="200" placeholder="交易過程如何？東西跟描述一樣嗎？"></textarea>
        </div>
        <p class="form-error" id="reviewError"></p>
        <button type="submit" class="btn btn-small">送出評價</button>
        <p class="hint">同一位賣家只會保留你最新的一則評價。</p>
      </form>`;
  }

  box.innerHTML = `
    <h2>賣家評價　${reviews.length ? `<span class="stars">${stars(avg)}</span> ${avg.toFixed(1)}（${reviews.length} 則）` : '<span class="muted" style="font-weight:400">還沒有評價</span>'}</h2>
    ${reviews
      .map(
        (r) => `
      <div class="review">
        <span class="who">${escapeHtml(r.reviewerName)}</span><span class="stars">${stars(r.rating)}</span>
        <span class="when">${escapeHtml(formatDate(r.createdAt))}</span>
        ${r.comment ? `<p>${escapeHtml(r.comment)}</p>` : ''}
      </div>`
      )
      .join('')}
    ${form}`;

  const login = document.getElementById('reviewLogin');
  if (login) login.addEventListener('click', (e) => { e.preventDefault(); goLogin(); });

  const reviewForm = document.getElementById('reviewForm');
  if (reviewForm) {
    reviewForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('reviewError');
      err.textContent = '';
      try {
        await backend.addReview(product.seller, {
          rating: document.getElementById('rating').value,
          comment: document.getElementById('comment').value,
        });
        toast('已送出評價');
        renderReviews(await backend.listReviews(product.seller));
      } catch (error) {
        err.textContent = error.message;
      }
    });
  }
}

async function toggleFavorite() {
  if (!me) return goLogin();
  try {
    const { favorited, favCount } = await backend.toggleFavorite(product._id);
    me.favorites = favorited ? [...me.favorites, product._id] : me.favorites.filter((x) => !same(x, product._id));
    const btn = document.getElementById('favBtn');
    btn.textContent = favorited ? '♥ 已收藏' : '♡ 收藏';
    btn.classList.toggle('fav-on', favorited);
    document.getElementById('favCount').textContent = favCount;
  } catch (err) {
    toast(err.message);
  }
}

async function toggleFollow() {
  if (!me) return goLogin();
  try {
    const { following } = await backend.toggleFollow(product.seller);
    me.following = following ? [...me.following, product.seller] : me.following.filter((x) => !same(x, product.seller));
    const btn = document.getElementById('followBtn');
    btn.textContent = following ? '✓ 已追蹤' : '＋ 追蹤賣家';
    btn.classList.toggle('fav-on', following);
  } catch (err) {
    toast(err.message);
  }
}

async function deleteProduct() {
  if (!confirm(`確定要${isOwner() ? '刪除' : '下架'}「${product.title}」嗎？這個動作無法復原。`)) return;
  try {
    await backend.deleteProduct(product._id);
    toast('已刪除');
    setTimeout(() => (location.href = 'index.html'), 600);
  } catch (err) {
    toast(err.message);
  }
}

async function share() {
  const url = location.href;
  if (navigator.share && !DEMO) {
    try {
      await navigator.share({ title: product.title, text: `${product.title} ${formatPrice(product.price)}`, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(DEMO ? '已複製連結（示範模式的連結只有這台電腦打得開）' : '連結已複製，可以貼給朋友了');
  } catch {
    prompt('複製這個連結：', url);
  }
}

// 檢舉對話框
const reportDialog = document.getElementById('reportDialog');
document.getElementById('reportCancel').addEventListener('click', () => reportDialog.close());
document.getElementById('reportForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = document.getElementById('reportError');
  err.textContent = '';
  try {
    await backend.createReport({
      productId: product._id,
      reason: document.getElementById('reportReason').value,
      detail: document.getElementById('reportDetail').value,
    });
    reportDialog.close();
    document.getElementById('reportForm').reset();
    toast('已送出檢舉，管理員會盡快處理');
  } catch (error) {
    err.textContent = error.message;
  }
});

(async () => {
  if (!id) {
    app.innerHTML = '<p class="empty">缺少商品編號</p>';
    return;
  }
  try {
    [product, me] = await Promise.all([backend.getProduct(id), getMe()]);
    const reviews = product.seller ? await backend.listReviews(product.seller) : [];
    render(product, reviews);
  } catch (err) {
    app.innerHTML = `<p class="empty">${escapeHtml(err.message)}　<a href="index.html">回首頁</a></p>`;
  }
})();
