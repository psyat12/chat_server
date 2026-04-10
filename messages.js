/**
 * routes/messages.js
 *
 * REST endpoints for message history retrieval:
 *   GET /api/messages/:room  – Fetch paginated message history for a room
 *
 * All routes require a valid JWT (protect middleware).
 */

const express = require('express');
const Message = require('../models/Message');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── GET /api/messages/:room ──────────────────────────────────────────────────
router.get('/:room', protect, async (req, res) => {
  try {
    const { room } = req.params;

    // Pagination: ?limit=50&before=<ISO timestamp or ObjectId>
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100); // cap at 100
    const before = req.query.before; // optional cursor (ISO date string)

    const filter = { room };
    if (before) {
      const cursor = new Date(before);
      if (isNaN(cursor.getTime())) {
        return res.status(400).json({ error: 'Invalid "before" date.' });
      }
      filter.createdAt = { $lt: cursor };
    }

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 }) // newest first
      .limit(limit)
      .lean(); // plain JS objects, faster than full Mongoose docs

    // Return in chronological order (oldest → newest) for the client to render
    messages.reverse();

    res.json({
      room,
      count: messages.length,
      messages,
    });
  } catch (err) {
    console.error('[Messages] Fetch error:', err);
    res.status(500).json({ error: 'Could not retrieve messages.' });
  }
});

module.exports = router;
