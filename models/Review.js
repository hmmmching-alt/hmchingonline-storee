const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // 被評價的人
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reviewerName: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 200, default: '' },
  createdAt: { type: Date, default: Date.now },
});

reviewSchema.index({ seller: 1, reviewer: 1 }, { unique: true }); // 每人對同一賣家只留一則（再送出會更新）

module.exports = mongoose.model('Review', reviewSchema);
