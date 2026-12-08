const mongoose = require('mongoose');

const CATEGORIES = ['3C 電腦', '書籍教材', '生活家電', '服飾包包', '其他'];
const CONDITIONS = ['全新', '9成新', '8成新', '7成新', '6成新以下'];

const productSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 60 },
  category: { type: String, required: true, enum: CATEGORIES },
  price: { type: Number, required: true, min: 0, max: 10000000 },
  condition: { type: String, required: true, enum: CONDITIONS },
  location: { type: String, required: true, trim: true, maxlength: 30 }, // 賣家自填的大致地點
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  images: { type: [String], validate: (v) => v.length >= 1 && v.length <= 5 },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sellerName: { type: String, required: true, trim: true, maxlength: 20 }, // 刊登當下的暱稱
  views: { type: Number, default: 0 },
  favCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

productSchema.index({ createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ seller: 1, createdAt: -1 });

module.exports = {
  Product: mongoose.model('Product', productSchema),
  CATEGORIES,
  CONDITIONS,
};
