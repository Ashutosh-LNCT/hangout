const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    avatarUrl: { type: String, default: '' }, // photo URL for the user
  },
  { timestamps: true }
);

module.exports = mongoose.model('Member', memberSchema);
