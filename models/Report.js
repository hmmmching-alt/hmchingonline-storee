const mongoose = require('mongoose');

const REASONS = ['疑似詐騙', '違規商品', '資訊不實', '其他'];

const reportSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productTitle: { type: String, required: true }, // 商品被下架後仍看得到名稱
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reporterName: { type: String, required: true },
  reason: { type: String, required: true, enum: REASONS },
  detail: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['待處理', '已處理'], default: '待處理' },
  createdAt: { type: Date, default: Date.now },
});

reportSchema.index({ status: 1, createdAt: -1 });

module.exports = { Report: mongoose.model('Report', reportSchema), REASONS };
