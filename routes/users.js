const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Review = require('../models/Review');
const { Product } = require('../models/Product');
const { requireAuth } = require('../utils/auth');

const router = express.Router();

function validId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: '找不到這位使用者' });
  next();
}

// 個人頁資料（任何人都能看）
router.get('/:id', validId, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('nickname createdAt').lean();
    if (!user) return res.status(404).json({ error: '找不到這位使用者' });

    const [products, followerCount, stats] = await Promise.all([
      Product.find({ seller: user._id }).sort({ createdAt: -1 }).limit(60).lean(),
      User.countDocuments({ following: user._id }),
      Review.aggregate([
        { $match: { seller: user._id } },
        { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
      ]),
    ]);
    res.json({
      user,
      products,
      followerCount,
      ratingAvg: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0,
      reviewCount: stats[0] ? stats[0].n : 0,
    });
  } catch (err) {
    next(err);
  }
});

// 追蹤／取消追蹤賣家
router.post('/:id/follow', requireAuth, validId, async (req, res, next) => {
  try {
    if (String(req.user._id) === req.params.id) return res.status(400).json({ error: '不能追蹤自己' });
    if (!(await User.exists({ _id: req.params.id }))) return res.status(404).json({ error: '找不到這位使用者' });

    const following = req.user.following.some((x) => String(x) === req.params.id);
    await User.updateOne(
      { _id: req.user._id },
      following ? { $pull: { following: req.params.id } } : { $addToSet: { following: req.params.id } }
    );
    res.json({ following: !following });
  } catch (err) {
    next(err);
  }
});

// 某位賣家收到的評價
router.get('/:id/reviews', validId, async (req, res, next) => {
  try {
    const reviews = await Review.find({ seller: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('reviewerName rating comment createdAt')
      .lean();
    res.json(reviews);
  } catch (err) {
    next(err);
  }
});

// 留評價（星星 1～5 加留言）；同一人再送出會更新原本那則
router.post('/:id/reviews', requireAuth, validId, async (req, res, next) => {
  try {
    if (String(req.user._id) === req.params.id) return res.status(400).json({ error: '不能評價自己' });
    if (!(await User.exists({ _id: req.params.id }))) return res.status(404).json({ error: '找不到這位使用者' });

    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: '請選 1～5 顆星' });
    if (comment.length > 200) return res.status(400).json({ error: '留言最多 200 字' });

    await Review.findOneAndUpdate(
      { seller: req.params.id, reviewer: req.user._id },
      { rating, comment, reviewerName: req.user.nickname, createdAt: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({});
  } catch (err) {
    next(err);
  }
});

module.exports = router;
