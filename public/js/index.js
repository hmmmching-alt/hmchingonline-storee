const listEl = document.getElementById('productList');
const searchInput = document.getElementById('searchInput');
const filterForm = document.getElementById('filterForm');

// 目前選的條件（分類、新舊程度、排序用按鈕選，其餘用輸入框）
let category = '';

function currentFilters() {
  return {
    q: searchInput.value.trim(),
    category,
    condition: document.getElementById('condition').value,
    sort: document.getElementById('sort').value,
    minPrice: document.getElementById('minPrice').value,
    maxPrice: document.getElementById('maxPrice').value,
    region: document.getElementById('region').value.trim(),
  };
}

async function load() {
  listEl.innerHTML = '<p class="empty">載入中…</p>';
  try {
    const items = await backend.listProducts(currentFilters());
    listEl.innerHTML = items.length
      ? items.map(productCard).join('')
      : '<p class="empty">沒有符合條件的商品，<a href="sell.html">來刊登一件吧</a></p>';
  } catch (err) {
    listEl.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}

// 下拉選單一改就重新篩選
['condition', 'sort'].forEach((id) => document.getElementById(id).addEventListener('change', load));

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    category = chip.dataset.category || '';
    load();
  });
});

document.getElementById('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  load();
});
filterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  load();
});

document.getElementById('resetBtn').addEventListener('click', () => {
  filterForm.reset();
  searchInput.value = '';
  category = '';
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', !c.dataset.category));
  load();
});

load();
