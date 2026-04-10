/**
 * server.js - Application entry point.
 *
 * Wires together:
 *   - Express (HTTP API)
 *   - Socket.io (WebSocket layer)
 *   - MongoDB (via Mongoose)
 *
 * Start the server:
 *   node server.js          (production)
 *   npm run dev             (development, with nodemon hot-reload)
 */

'use strict';

// Load environment variables FIRST (before any other module reads process.env)
require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/database');
const initSockets = require('./sockets/index');
const { apiLimiter } = require('./middleware/rateLimiter');

// ── Route imports ─────────────────────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/messages');
const roomRoutes = require('./routes/rooms');

// ── Express app setup ─────────────────────────────────────────────────────────
const app = express();

// Parse JSON bodies
app.use(express.json({ limit: '10kb' })); // reject suspiciously large payloads

// CORS
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Apply rate limiting to all /api/* routes
app.use('/api', apiLimiter);

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/rooms', roomRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// ── Global error handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[Express] Unhandled error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'An unexpected error occurred.',
  });
});

// ── HTTP server + Socket.io ───────────────────────────────────────────────────
const httpServer = http.createServer(app);
initSockets(httpServer);

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

const start = async () => {
  await connectDB(); // connect to MongoDB before accepting traffic

  httpServer.listen(PORT, () => {
    console.log(`\n🚀 Chat server running on http://localhost:${PORT}`);
    console.log(`   WebSocket endpoint: ws://localhost:${PORT}`);
    console.log(`   Health check:       http://localhost:${PORT}/health\n`);
  });
};

start();

// ── Graceful shutdown ─────────────────────────────────────────────────────────
// Ensures in-flight requests finish and the DB connection closes cleanly.
const shutdown = async (signal) => {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully…`);
  httpServer.close(async () => {
    const mongoose = require('mongoose');
    await mongoose.connection.close();
    console.log('[Server] HTTP server and DB connection closed.');
    process.exit(0);
  });

  // Force exit if graceful shutdown takes too long
  setTimeout(() => {
    console.error('[Server] Forced exit after timeout.');
    process.exit(1);
  }, 10_000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Log unhandled promise rejections instead of silently swallowing them
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason);
});
