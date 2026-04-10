/**
 * sockets/index.js
 *
 * Initialises Socket.io on the HTTP server and wires up:
 *   1. JWT authentication middleware (runs on every connection handshake)
 *   2. Chat event handlers (per socket)
 *
 * Authentication flow:
 *   Client connects with: { auth: { token: "<JWT>" } }
 *   The middleware verifies the token; invalid connections are rejected
 *   before any event handler runs.
 */

const { Server } = require('socket.io');
const { verifySocketToken } = require('../middleware/auth');
const { registerChatHandlers } = require('./chatHandler');

/**
 * Attach Socket.io to the provided HTTP server.
 *
 * @param {import('http').Server} httpServer
 * @returns {import('socket.io').Server}
 */
const initSockets = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST'],
    },
    // Ping timeout / interval – tune these for your network
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  // ── Authentication middleware ──────────────────────────────────────────────
  // Runs before the 'connection' event; reject bad tokens here.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const decoded = verifySocketToken(token);

      // Attach decoded user to the socket so handlers can access it
      socket.user = decoded; // { id, username }
      next();
    } catch (err) {
      // Passing an Error to next() rejects the connection and sends the
      // message back to the client as a connection_error event.
      next(new Error(`Authentication failed: ${err.message}`));
    }
  });

  // ── Connection handler ────────────────────────────────────────────────────
  io.on('connection', (socket) => {
    registerChatHandlers(socket, io);
  });

  console.log('[Socket] Socket.io initialised');
  return io;
};

module.exports = initSockets;
