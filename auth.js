/**
 * middleware/auth.js
 *
 * Express middleware that verifies a JWT from the Authorization header.
 * Attaches the decoded payload to req.user on success.
 *
 * Also exports a standalone verifySocketToken() helper used by the
 * Socket.io handshake to authenticate WebSocket connections.
 */

const jwt = require('jsonwebtoken');

// ── HTTP middleware ──────────────────────────────────────────────────────────

/**
 * Protects Express routes by requiring a valid Bearer token.
 *
 * Usage:
 *   router.get('/protected', protect, (req, res) => { ... })
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided. Please log in.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, username, iat, exp }
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError' ? 'Token has expired.' : 'Invalid token.';
    return res.status(401).json({ error: message });
  }
};

// ── Socket.io helper ─────────────────────────────────────────────────────────

/**
 * Verify a JWT string (used during Socket.io handshake).
 *
 * @param {string} token - Raw JWT string
 * @returns {{ id: string, username: string }} Decoded payload
 * @throws {Error} If the token is missing, expired, or invalid
 */
const verifySocketToken = (token) => {
  if (!token) throw new Error('No token provided.');
  return jwt.verify(token, process.env.JWT_SECRET);
};

module.exports = { protect, verifySocketToken };
