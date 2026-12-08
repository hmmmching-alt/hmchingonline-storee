const express = require('express');
const Favorite = require('../models/Favorite');
const User = require('../models/User');
const { Product } = require('../models/Product');
const { requireAuth } = require('../utils/auth');

const router = express.Router();
router.use(requireAuth);

// 我收藏的商品
router.get('/favorites', async (req, res, next) => {
  try {
    const favs = await Favorite.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    const products = await Product.find({ _id: { $in: favs.map((f) => f.product) } }).lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    res.json(favs.map((f) => byId.get(String(f.product))).filter(Boolean));
  } catch (err) {
    next(err);
  }
});

// 我追蹤的賣家
router.get('/following', async (req, res, next) => {
  try {
    const users = await User.find({ _id: { $in: req.user.following } }).select('nickname').lean();
    res.json(users);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
