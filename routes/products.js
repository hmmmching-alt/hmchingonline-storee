const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');
const { Product, CATEGORIES, CONDITIONS } = require('../models/Product');
const Favorite = require('../models/Favorite');
const { requireAuth } = require('../utils/auth');

const router = express.Router();

const { saveImage, removeImages, EXT } = require('../utils/storage');

// 先放在記憶體，驗證通過後再由 storage 存到本機或 Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(new Error('只能上傳 JPG、PNG、WEBP、GIF 圖片'));
  },
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  new: { createdAt: -1 },
  priceAsc: { price: 1, createdAt: -1 },
  priceDesc: { price: -1, createdAt: -1 },
  popular: { favCount: -1, views: -1, createdAt: -1 },
};

// 刊登商品（需要登入）
router.post('/', requireAuth, upload.array('images', 5), async (req, res, next) => {
  const files = req.files || [];
  try {
    const b = req.body;
    const title = (b.title || '').trim();
    const location = (b.location || '').trim();
    const description = (b.description || '').trim();
    const price = Number(b.price);

    let error = null;
    if (!files.length) error = '請至少上傳 1 張照片';
    else if (!title || title.length > 60) error = '商品名稱請填 1～60 字';
    else if (!CATEGORIES.includes(b.category)) error = '請選擇分類';
    else if (!Number.isInteger(price) || price < 0 || price > 10000000) error = '價格請填 0～10,000,000 的整數';
    else if (!CONDITIONS.includes(b.condition)) error = '請選擇商品狀況';
    else if (!location || location.length > 30) error = '請填寫大致地點（30 字以內）';
    else if (description.length > 1000) error = '商品描述最多 1000 字';

    if (error) {
      return res.status(400).json({ error });
    }

    const images = [];
    try {
      for (const f of files) images.push(await saveImage(f));
    } catch (err) {
      removeImages(images);
      return res.status(502).json({ error: err.message });
    }

    const product = await Product.create({
      title,
      category: b.category,
      price,
      condition: b.condition,
      location,
      description,
      seller: req.user._id,
      sellerName: req.user.nickname,
      images,
    });
    res.status(201).json({ id: product._id });
  } catch (err) {
    next(err);
  }
});

// 商品列表：?q=&category=&minPrice=&maxPrice=&condition=&region=&sort=new|priceAsc|priceDesc|popular
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    const q = String(req.query.q || '').trim().slice(0, 50);
    const region = String(req.query.region || '').trim().slice(0, 30);
    const category = String(req.query.category || '');
    const condition = String(req.query.condition || '');
    if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
    if (region) filter.location = { $regex: escapeRegex(region), $options: 'i' };
    if (CATEGORIES.includes(category)) filter.category = category;
    if (CONDITIONS.includes(condition)) filter.condition = condition;

    const price = {};
    if (req.query.minPrice && Number.isFinite(Number(req.query.minPrice))) price.$gte = Number(req.query.minPrice);
    if (req.query.maxPrice && Number.isFinite(Number(req.query.maxPrice))) price.$lte = Number(req.query.maxPrice);
    if (Object.keys(price).length) filter.price = price;

    const sort = SORTS[req.query.sort] || SORTS.new;
    const items = await Product.find(filter).sort(sort).limit(60).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// 單一商品（每次查看瀏覽數 +1）
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: '找不到這個商品' });
    const product = await Product.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }, { new: true }).lean();
    if (!product) return res.status(404).json({ error: '找不到這個商品' });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

// 刪除／下架：賣家本人或管理員
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: '找不到這個商品' });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: '找不到這個商品' });
    const isOwner = String(product.seller) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') return res.status(403).json({ error: '你沒有權限刪除這個商品' });

    await Product.deleteOne({ _id: product._id });
    await Favorite.deleteMany({ product: product._id });
    removeImages(product.images);
    res.json({});
  } catch (err) {
    next(err);
  }
});

// 收藏／取消收藏（按一次收藏，再按一次取消）
router.post('/:id/favorite', requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id) || !(await Product.exists({ _id: id }))) {
      return res.status(404).json({ error: '找不到這個商品' });
    }
    let favorited;
    const removed = await Favorite.findOneAndDelete({ user: req.user._id, product: id });
    if (removed) {
      favorited = false;
      await Product.updateOne({ _id: id }, { $inc: { favCount: -1 } });
    } else {
      try {
        await Favorite.create({ user: req.user._id, product: id });
        await Product.updateOne({ _id: id }, { $inc: { favCount: 1 } });
      } catch (err) {
        if (err.code !== 11000) throw err; // 連點太快造成重複，視為已收藏
      }
      favorited = true;
    }
    const p = await Product.findById(id).select('favCount').lean();
    res.json({ favorited, favCount: Math.max(0, p.favCount) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
