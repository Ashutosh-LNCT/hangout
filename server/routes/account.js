const express = require('express');
const bcrypt = require('bcryptjs');
const { protect } = require('../middleware/authMiddleware');
const Member = require('../models/Member');

const router = express.Router();

/**
 * GET /api/account  (mounted path)
 * Get current logged-in user account info
 */
router.get('/', protect, async (req, res) => {
  try {
    const member = await Member.findById(req.user.id).lean();
    if (!member) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      id: member._id,
      username: member.username,
      email: member.email,
      avatarUrl: member.avatarUrl || '',
    });
  } catch (err) {
    console.error('Get account error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * PUT /api/account
 * body: { username?, avatarUrl? }
 */
router.put('/', protect, async (req, res) => {
  try {
    const { username, avatarUrl } = req.body;

    const member = await Member.findById(req.user.id);
    if (!member) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (username && username !== member.username) {
      const existing = await Member.findOne({
        username,
        _id: { $ne: member._id },
      });
      if (existing) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      member.username = username;
    }

    if (typeof avatarUrl === 'string') {
      member.avatarUrl = avatarUrl;
    }

    await member.save();

    res.json({
      id: member._id,
      username: member.username,
      email: member.email,
      avatarUrl: member.avatarUrl || '',
    });
  } catch (err) {
    console.error('Update account error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

/**
 * PUT /api/account/password
 * body: { currentPassword, newPassword }
 */
router.put('/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: 'Current and new password are required' });
    }

    const member = await Member.findById(req.user.id);
    if (!member) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, member.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(10);
    member.password = await bcrypt.hash(newPassword, salt);
    await member.save();

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('Update password error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
