const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const ChatMessage = require('../models/ChatMessage');

const router = express.Router();

/**
 * GET /api/messages/:roomId
 * Get previous messages for a room (group or DM)
 */
router.get('/:roomId', protect, async (req, res) => {
  try {
    const { roomId } = req.params;

    const msgs = await ChatMessage.find({ roomId })
      .sort({ createdAt: 1 })
      .lean();

    res.json(msgs);
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
