// 站內訊息：沒有即時推播，按「重新整理」或換頁才會看到新訊息
const convListEl = document.getElementById('convList');
const threadEl = document.getElementById('thread');

let me = null;
let current = null; // { withId, productId }
const same = (a, b) => String(a) === String(b);

function sameConv(c) {
  return current && same(c.other._id, current.withId) && String(c.product ? c.product._id : '') === String(current.productId || '');
}

async function loadConversations() {
  const convs = await backend.conversations();
  convListEl.innerHTML = convs.length
    ? convs
        .map(
          (c, i) => `
      <a class="conv ${sameConv(c) ? 'active' : ''}" data-i="${i}">
        <div class="who">${escapeHtml(c.other.nickname)}${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</div>
        ${c.product ? `<div class="prod">關於：${escapeHtml(c.product.title)}</div>` : ''}
        <div class="last">${escapeHtml(c.lastText)}</div>
      </a>`
        )
        .join('')
    : '<div class="chat-empty" style="padding:30px 16px">還沒有任何對話</div>';
  convListEl.querySelectorAll('.conv').forEach((el) => {
    el.addEventListener('click', () => {
      const c = convs[Number(el.dataset.i)];
      openThread(c.other._id, c.product ? c.product._id : null);
    });
  });
}

async function openThread(withId, productId) {
  current = { withId, productId };
  threadEl.innerHTML = '<div class="chat-empty">載入中…</div>';
  try {
    const t = await backend.thread(withId, productId);
    threadEl.innerHTML = `
      <div class="thread-head">
        <div>
          <a href="profile.html?id=${encodeURIComponent(t.with._id)}">${escapeHtml(t.with.nickname)}</a>
          ${t.product ? `<div class="sub">關於商品：<a href="product.html?id=${encodeURIComponent(t.product._id)}">${escapeHtml(t.product.title)}</a></div>` : ''}
        </div>
        <button class="btn btn-small btn-outline" id="refreshBtn">重新整理</button>
      </div>
      <div class="msgs" id="msgs">
        ${
          t.messages.length
            ? t.messages
                .map(
                  (m) => `
          <div class="bubble ${same(m.from, me._id) ? 'mine' : ''}">${escapeHtml(m.text)}<time>${escapeHtml(formatDateTime(m.createdAt))}</time></div>`
                )
                .join('')
            : '<div class="chat-empty" style="padding:40px 0">還沒有訊息，傳第一句吧！</div>'
        }
      </div>
      <form class="send-row" id="sendForm">
        <textarea id="msgText" rows="2" maxlength="500" placeholder="輸入訊息（可以聊價格、面交時間）" required></textarea>
        <button type="submit" class="btn btn-small">送出</button>
      </form>`;

    const msgs = document.getElementById('msgs');
    msgs.scrollTop = msgs.scrollHeight;
    document.getElementById('refreshBtn').addEventListener('click', () => { openThread(withId, productId); loadConversations(); });
    document.getElementById('sendForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('msgText');
      try {
        await backend.sendMessage({ to: withId, product: productId, text: input.value });
        await openThread(withId, productId);
        loadConversations();
      } catch (err) {
        toast(err.message);
      }
    });
    loadConversations(); // 打開後未讀會變成已讀，順便更新左邊
  } catch (err) {
    threadEl.innerHTML = `<div class="chat-empty">${escapeHtml(err.message)}</div>`;
  }
}

(async () => {
  me = await getMe();
  if (!me) return goLogin();
  await loadConversations();
  const params = new URLSearchParams(location.search);
  const to = params.get('to');
  if (to) openThread(to, params.get('product') || null);
  if (DEMO) {
    const tip = document.createElement('p');
    tip.className = 'hint';
    tip.style.marginTop = '12px';
    tip.textContent = '示範模式下，示範賣家不會回覆訊息；你可以先看看訊息送出後的樣子。';
    document.querySelector('main').appendChild(tip);
  }
})();
