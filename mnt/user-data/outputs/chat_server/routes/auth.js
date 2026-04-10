/**
 * routes/auth.js
 *
 * Authentication routes:
 *   POST /api/auth/register  – Create a new user account
 *   POST /api/auth/login     – Log in and receive a JWT
 *   GET  /api/auth/me        – Return the current user's profile (protected)
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// ── Helper: sign a JWT for a user ────────────────────────────────────────────
const signToken = (user) =>
  jwt.sign(
    { id: user._id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

// ── POST /api/auth/register ──────────────────────────────────────────────────
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    // Basic presence check (Mongoose validators handle the rest)
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    // Check for duplicate username
    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ error: 'Username already taken.' });
    }

    const user = await User.create({ username, password });
    const token = signToken(user);

    res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: { id: user._id, username: user.username },
    });
  } catch (err) {
    // Surface Mongoose validation errors cleanly
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ error: messages.join(' ') });
    }
    console.error('[Auth] Register error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// ── POST /api/auth/login ─────────────────────────────────────────────────────
router.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    // Explicitly select password (it has select: false on the schema)
    const user = await User.findOne({ username }).select('+password');

    // Use a generic message to avoid leaking whether the username exists
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = signToken(user);

    res.json({
      message: 'Logged in successfully.',
      token,
      user: { id: user._id, username: user.username },
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// ── GET /api/auth/me (protected) ─────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    res.json({ user: { id: user._id, username: user.username, createdAt: user.createdAt } });
  } catch (err) {
    console.error('[Auth] /me error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

module.exports = router;
