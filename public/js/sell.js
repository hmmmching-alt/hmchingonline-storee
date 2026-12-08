const form = document.getElementById('sellForm');
const loginNotice = document.getElementById('loginNotice');
const fileInput = document.getElementById('images');
const dropzone = document.getElementById('dropzone');
const dzCount = document.getElementById('dzCount');
const preview = document.getElementById('preview');
const errorEl = document.getElementById('formError');
const submitBtn = document.getElementById('submitBtn');

const MAX_FILES = 5;
const MAX_SIZE = 5 * 1024 * 1024;
let files = []; // 目前選好的照片（可以分次加入、可以單張移除）
let urls = [];

// 沒登入就不能刊登
getMe().then((me) => {
  if (me) form.hidden = false;
  else loginNotice.hidden = false;
});
document.getElementById('goLoginBtn').addEventListener('click', goLogin);

function render() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = files.map((f) => URL.createObjectURL(f));
  preview.innerHTML = urls
    .map(
      (u, i) => `
      <div class="thumb">
        <img src="${u}" alt="預覽 ${i + 1}">
        ${i === 0 ? '<span class="cover">封面</span>' : ''}
        <button type="button" data-i="${i}" aria-label="移除這張照片">✕</button>
      </div>`
    )
    .join('');
  dzCount.textContent = files.length
    ? `已選 ${files.length} / ${MAX_FILES} 張・還可以再加 ${MAX_FILES - files.length} 張`
    : '還沒選照片・最多 5 張・第一張會當封面';
  preview.querySelectorAll('button').forEach((btn) =>
    btn.addEventListener('click', () => {
      files.splice(Number(btn.dataset.i), 1);
      sync();
    })
  );
}

// 把 files 同步回 input，這樣送出表單時才會帶到
function sync() {
  const dt = new DataTransfer();
  files.forEach((f) => dt.items.add(f));
  fileInput.files = dt.files;
  render();
}

function addFiles(list) {
  const picked = [...list];
  const images = picked.filter((f) => /^image\/(jpeg|png|webp|gif)$/.test(f.type));
  if (images.length < picked.length) toast('只收 JPG、PNG、WEBP、GIF 圖片');
  for (const f of images) {
    if (f.size > MAX_SIZE) {
      toast(`「${f.name}」超過 5MB，已略過`);
      continue;
    }
    if (files.length >= MAX_FILES) {
      toast('最多 5 張照片');
      break;
    }
    files.push(f);
  }
  sync();
}

fileInput.addEventListener('change', () => addFiles(fileInput.files));

['dragenter', 'dragover'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag');
  })
);
['dragleave', 'drop'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag');
  })
);
dropzone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
  if (!files.length) {
    errorEl.textContent = '請至少上傳 1 張照片';
    return;
  }
  submitBtn.disabled = true;
  submitBtn.textContent = '上傳中…';
  try {
    const { id } = await backend.createProduct(form, [...files]);
    location.href = 'product.html?id=' + encodeURIComponent(id);
  } catch (err) {
    errorEl.textContent = err.message;
    submitBtn.disabled = false;
    submitBtn.textContent = '刊登商品';
  }
});
