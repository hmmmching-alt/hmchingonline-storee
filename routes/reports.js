const express = require('express');
const mongoose = require('mongoose');
const { Report, REASONS } = require('../models/Report');
const { Product } = require('../models/Product');
const { requireAuth, requireAdmin } = require('../utils/auth');

const router = express.Router();

// 檢舉商品（需要登入）
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { productId, reason } = req.body;
    const detail = String(req.body.detail || '').trim();
    if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ error: '商品編號不正確' });
    if (!REASONS.includes(reason)) return res.status(400).json({ error: '請選擇檢舉原因' });
    if (detail.length > 500) return res.status(400).json({ error: '補充說明最多 500 字' });

    const product = await Product.findById(productId).select('title').lean();
    if (!product) return res.status(404).json({ error: '找不到這個商品' });

    await Report.create({
      product: product._id,
      productTitle: product.title,
      reporter: req.user._id,
      reporterName: req.user.nickname,
      reason,
      detail,
    });
    res.status(201).json({});
  } catch (err) {
    next(err);
  }
});

// 後台：檢舉列表（管理員）
router.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const reports = await Report.find().sort({ status: -1, createdAt: -1 }).limit(200).lean();
    const existing = await Product.find({ _id: { $in: reports.map((r) => r.product) } }).distinct('_id');
    const alive = new Set(existing.map(String));
    // status 排序：'待處理' 會排在 '已處理' 前面
    res.json(reports.map((r) => ({ ...r, productExists: alive.has(String(r.product)) })));
  } catch (err) {
    next(err);
  }
});

// 後台：標記已處理
router.post('/admin/:id/resolve', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: '找不到這筆檢舉' });
    const r = await Report.findByIdAndUpdate(req.params.id, { status: '已處理' });
    if (!r) return res.status(404).json({ error: '找不到這筆檢舉' });
    res.json({});
  } catch (err) {
    next(err);
  }
});

module.exports = router;
