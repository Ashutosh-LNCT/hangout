const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const Member = require('../models/Member');

const router = express.Router();

/**
 * GET /api/users
 * Get list of all users
 */
router.get('/', protect, async (req, res) => {
  try {
    const users = await Member.find({}, '_id username email avatarUrl').lean();
    res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
