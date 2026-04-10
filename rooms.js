/**
 * routes/rooms.js
 *
 * REST endpoints for room management:
 *   GET  /api/rooms         – List all rooms
 *   POST /api/rooms         – Create a new room
 *   GET  /api/rooms/:name   – Get a single room's details
 *
 * All routes require a valid JWT (protect middleware).
 */

const express = require('express');
const Room = require('../models/Room');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/rooms ────────────────────────────────────────────────────────────
router.get('/', protect, async (req, res) => {
  try {
    const rooms = await Room.find().sort({ createdAt: -1 }).lean();
    res.json({ count: rooms.length, rooms });
  } catch (err) {
    console.error('[Rooms] List error:', err);
    res.status(500).json({ error: 'Could not retrieve rooms.' });
  }
});

// ── POST /api/rooms ───────────────────────────────────────────────────────────
router.post('/', protect, async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Room name is required.' });
    }

    // Normalise: lowercase and replace spaces with hyphens
    const normalisedName = name.trim().toLowerCase().replace(/\s+/g, '-');

    const existing = await Room.findOne({ name: normalisedName });
    if (existing) {
      return res.status(409).json({ error: `Room "${normalisedName}" already exists.` });
    }

    const room = await Room.create({
      name: normalisedName,
      description: description?.trim() || '',
      createdBy: req.user.username,
    });

    res.status(201).json({ message: 'Room created.', room });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ error: messages.join(' ') });
    }
    console.error('[Rooms] Create error:', err);
    res.status(500).json({ error: 'Could not create room.' });
  }
});

// ── GET /api/rooms/:name ──────────────────────────────────────────────────────
router.get('/:name', protect, async (req, res) => {
  try {
    const room = await Room.findOne({ name: req.params.name }).lean();
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    res.json({ room });
  } catch (err) {
    console.error('[Rooms] Get error:', err);
    res.status(500).json({ error: 'Could not retrieve room.' });
  }
});

module.exports = router;
