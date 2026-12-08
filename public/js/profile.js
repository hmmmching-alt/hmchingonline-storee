// 個人頁：profile.html 看自己的；profile.html?id=xxx 看別人的
const app = document.getElementById('app');
const same = (a, b) => String(a) === String(b);

function reviewHtml(r) {
  return `
    <div class="review">
      <span class="who">${escapeHtml(r.reviewerName)}</span><span class="stars">${stars(r.rating)}</span>
      <span class="when">${escapeHtml(formatDate(r.createdAt))}</span>
      ${r.comment ? `<p>${escapeHtml(r.comment)}</p>` : ''}
    </div>`;
}

(async () => {
  try {
    const me = await getMe();
    const targetId = new URLSearchParams(location.search).get('id') || (me && me._id);
    if (!targetId) return goLogin();

    const isSelf = me && same(me._id, targetId);
    const [info, reviews] = await Promise.all([backend.getUser(targetId), backend.listReviews(targetId)]);
    const { user, products, followerCount, ratingAvg, reviewCount } = info;
    document.title = `${user.nickname} - 二手市集`;

    let following = me && me.following.some((x) => same(x, targetId));
    const [favorites, followingUsers] = isSelf
      ? await Promise.all([backend.myFavorites(), backend.myFollowing()])
      : [[], []];

    app.innerHTML = `
      <section class="profile-head">
        <div class="avatar big">${escapeHtml(user.nickname.charAt(0))}</div>
        <div>
          <h1>${escapeHtml(user.nickname)}${isSelf ? ' <span class="muted" style="font-size:.9rem;font-weight:400">（這是你）</span>' : ''}</h1>
          <p class="stats">
            ${reviewCount ? `<span class="stars">${stars(ratingAvg)}</span> ${ratingAvg.toFixed(1)}（${reviewCount} 則評價）` : '尚無評價'}
            ・ <span id="followerCount">${followerCount}</span> 位追蹤者 ・ ${escapeHtml(formatDate(user.createdAt))} 加入
          </p>
        </div>
        ${isSelf ? '' : `<button class="btn btn-outline ${following ? 'fav-on' : ''}" id="followBtn">${following ? '✓ 已追蹤' : '＋ 追蹤'}</button>`}
      </section>

      <section class="block">
        <h2>${isSelf ? '我的刊登' : '刊登中的商品'}（${products.length}）</h2>
        <div class="product-list">
          ${products.length ? products.map(productCard).join('') : `<p class="empty">還沒有刊登商品${isSelf ? '，<a href="sell.html">去刊登第一件</a>' : ''}</p>`}
        </div>
      </section>

      ${
        isSelf
          ? `
      <section class="block">
        <h2>我的收藏（${favorites.length}）</h2>
        <div class="product-list">
          ${favorites.length ? favorites.map(productCard).join('') : '<p class="empty">還沒有收藏，逛逛商品頁按「♡ 收藏」吧</p>'}
        </div>
      </section>
      <section class="block">
        <h2>我追蹤的賣家（${followingUsers.length}）</h2>
        <div class="follow-list">
          ${
            followingUsers.length
              ? followingUsers.map((u) => `<a href="profile.html?id=${encodeURIComponent(u._id)}">${escapeHtml(u.nickname)}</a>`).join('')
              : '<span class="muted">還沒有追蹤任何賣家</span>'
          }
        </div>
      </section>`
          : ''
      }

      <section class="block">
        <h2>收到的評價（${reviews.length}）</h2>
        ${reviews.length ? reviews.map(reviewHtml).join('') : '<p class="muted">還沒有人留下評價</p>'}
      </section>`;

    const btn = document.getElementById('followBtn');
    if (btn) {
      btn.addEventListener('click', async () => {
        if (!me) return goLogin();
        try {
          const res = await backend.toggleFollow(targetId);
          following = res.following;
          me.following = following ? [...me.following, targetId] : me.following.filter((x) => !same(x, targetId));
          btn.textContent = following ? '✓ 已追蹤' : '＋ 追蹤';
          btn.classList.toggle('fav-on', following);
          const el = document.getElementById('followerCount');
          el.textContent = Number(el.textContent) + (following ? 1 : -1);
        } catch (err) {
          toast(err.message);
        }
      });
    }
  } catch (err) {
    app.innerHTML = `<p class="empty">${escapeHtml(err.message)}　<a href="index.html">回首頁</a></p>`;
  }
})();
