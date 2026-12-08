const express = require('express');
const mongoose = require('mongoose');
const Message = require('../models/Message');
const User = require('../models/User');
const { Product } = require('../models/Product');
const { requireAuth } = require('../utils/auth');

const router = express.Router();
router.use(requireAuth);

const validOrNull = (id) => (id && mongoose.isValidObjectId(id) ? id : null);

// 傳訊息：{ to, product?, text }
router.post('/', async (req, res, next) => {
  try {
    const to = validOrNull(req.body.to);
    const product = validOrNull(req.body.product);
    const text = String(req.body.text || '').trim();
    if (!to) return res.status(400).json({ error: '收件人不正確' });
    if (String(to) === String(req.user._id)) return res.status(400).json({ error: '不能傳訊息給自己' });
    if (!text || text.length > 500) return res.status(400).json({ error: '訊息請填 1～500 字' });
    if (!(await User.exists({ _id: to }))) return res.status(404).json({ error: '找不到收件人' });

    await Message.create({ from: req.user._id, to, product, text });
    res.status(201).json({});
  } catch (err) {
    next(err);
  }
});

// 對話列表：每個「對象 + 商品」一串，顯示最後一則與未讀數
router.get('/', async (req, res, next) => {
  try {
    const me = String(req.user._id);
    const msgs = await Message.find({ $or: [{ from: req.user._id }, { to: req.user._id }] })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const convs = new Map();
    for (const m of msgs) {
      const other = String(m.from) === me ? String(m.to) : String(m.from);
      const key = `${other}|${m.product || ''}`;
      if (!convs.has(key)) {
        convs.set(key, { other, product: m.product ? String(m.product) : null, lastText: m.text, lastAt: m.createdAt, unread: 0 });
      }
      if (String(m.to) === me && !m.read) convs.get(key).unread += 1;
    }

    const list = [...convs.values()];
    const users = await User.find({ _id: { $in: list.map((c) => c.other) } }).select('nickname').lean();
    const products = await Product.find({ _id: { $in: list.filter((c) => c.product).map((c) => c.product) } })
      .select('title')
      .lean();
    const uMap = new Map(users.map((u) => [String(u._id), u]));
    const pMap = new Map(products.map((p) => [String(p._id), p]));

    res.json(
      list.map((c) => ({
        other: { _id: c.other, nickname: uMap.get(c.other)?.nickname || '（已刪除的使用者）' },
        product: c.product ? { _id: c.product, title: pMap.get(c.product)?.title || '（已下架的商品）' } : null,
        lastText: c.lastText,
        lastAt: c.lastAt,
        unread: c.unread,
      }))
    );
  } catch (err) {
    next(err);
  }
});

// 一串對話：?with=對方id&product=商品id（打開時把對方傳來的訊息標成已讀）
router.get('/thread', async (req, res, next) => {
  try {
    const other = validOrNull(req.query.with);
    const product = validOrNull(req.query.product);
    if (!other) return res.status(400).json({ error: '對象不正確' });

    const otherUser = await User.findById(other).select('nickname').lean();
    if (!otherUser) return res.status(404).json({ error: '找不到這位使用者' });

    const filter = {
      product,
      $or: [
        { from: req.user._id, to: other },
        { from: other, to: req.user._id },
      ],
    };
    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(200).select('from text createdAt').lean();
    await Message.updateMany({ ...filter, to: req.user._id, read: false }, { read: true });

    const p = product ? await Product.findById(product).select('title').lean() : null;
    res.json({
      with: otherUser,
      product: product ? { _id: product, title: p ? p.title : '（已下架的商品）' } : null,
      messages,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
