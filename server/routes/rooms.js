const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const Room = require('../models/Room');

const router = express.Router();

const slugify = (name) =>
  name
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') 
    .replace(/^-+|-+$/g, '');

// GET /api/rooms
router.get('/', protect, async (req, res) => {
  try {
    const rooms = await Room.find().sort({ createdAt: 1 }).lean();
    res.json(rooms);
  } catch (err) {
    console.error('Get rooms error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/rooms
router.post('/', protect, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Room name is required' });
    }

    let slug = slugify(name);
    if (!slug) slug = `room-${Date.now()}`;

    let uniqueSlug = slug;
    let counter = 1;
    while (await Room.findOne({ slug: uniqueSlug })) {
      uniqueSlug = `${slug}-${counter++}`;
    }

    const room = await Room.create({
      name: name.trim(),
      slug: uniqueSlug,
      createdBy: req.user.id,
    });

    res.status(201).json(room);
  } catch (err) {
    console.error('Create room error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
