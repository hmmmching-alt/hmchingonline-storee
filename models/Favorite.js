const mongoose = require('mongoose');

const favoriteSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  createdAt: { type: Date, default: Date.now },
});

favoriteSchema.index({ user: 1, product: 1 }, { unique: true }); // 同一人同一商品只能收藏一次

module.exports = mongoose.model('Favorite', favoriteSchema);
