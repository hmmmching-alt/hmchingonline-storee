const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 100 },
  passwordHash: { type: String, required: true },
  nickname: { type: String, required: true, trim: true, maxlength: 20 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // 追蹤的賣家
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('User', userSchema);
