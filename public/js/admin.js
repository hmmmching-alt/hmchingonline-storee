// 管理後台：看檢舉、下架商品、標記已處理
const app = document.getElementById('app');

async function load() {
  const reports = await backend.listReports();
  if (!reports.length) {
    app.innerHTML = '<p class="empty">目前沒有任何檢舉</p>';
    return;
  }
  app.innerHTML = `
    <div class="table-wrap">
      <table class="admin-table">
        <thead>
          <tr><th>時間</th><th>商品</th><th>檢舉人</th><th>原因</th><th>說明</th><th>狀態</th><th>操作</th></tr>
        </thead>
        <tbody>
          ${reports
            .map((r) => {
              const pid = r.product || r.productId;
              const pending = r.status === '待處理';
              return `
            <tr>
              <td>${escapeHtml(formatDateTime(r.createdAt))}</td>
              <td>${r.productExists ? `<a href="product.html?id=${encodeURIComponent(pid)}" style="color:var(--main-dark);font-weight:700">${escapeHtml(r.productTitle)}</a>` : `${escapeHtml(r.productTitle)}<br><span class="muted">（已下架）</span>`}</td>
              <td>${escapeHtml(r.reporterName)}</td>
              <td>${escapeHtml(r.reason)}</td>
              <td>${escapeHtml(r.detail) || '<span class="muted">—</span>'}</td>
              <td class="${pending ? 'status-pending' : 'status-done'}">${escapeHtml(r.status)}</td>
              <td>
                <div class="actions">
                  ${r.productExists ? `<button class="btn btn-small btn-danger" data-act="takedown" data-id="${escapeHtml(r._id)}" data-pid="${escapeHtml(pid)}">下架商品</button>` : ''}
                  ${pending ? `<button class="btn btn-small btn-outline" data-act="resolve" data-id="${escapeHtml(r._id)}">標記已處理</button>` : ''}
                </div>
              </td>
            </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>`;

  app.querySelectorAll('button[data-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        if (btn.dataset.act === 'takedown') {
          if (!confirm('確定要下架這個商品嗎？下架後無法復原。')) return;
          await backend.deleteProduct(btn.dataset.pid);
          await backend.resolveReport(btn.dataset.id);
          toast('已下架商品並標記為已處理');
        } else {
          await backend.resolveReport(btn.dataset.id);
          toast('已標記為已處理');
        }
        load();
      } catch (err) {
        toast(err.message);
      }
    });
  });
}

(async () => {
  try {
    const me = await getMe();
    if (!me) return goLogin();
    if (me.role !== 'admin') {
      app.innerHTML = `<p class="empty">只有管理員可以使用這個頁面。${DEMO ? '<br>示範模式可以用 admin@demo.com ／ admin123 登入。' : ''}</p>`;
      return;
    }
    await load();
  } catch (err) {
    app.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
})();
