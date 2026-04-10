/**
 * sockets/chatHandler.js
 *
 * Core Socket.io event handlers for real-time chat.
 *
 * Events the server LISTENS for:
 *   join_room    – User wants to join a named room
 *   leave_room   – User wants to leave a room
 *   send_message – User sends a chat message to a room
 *   typing       – User is typing (broadcast to room, not saved)
 *   stop_typing  – User stopped typing
 *
 * Events the server EMITS:
 *   joined_room      – Confirms the user joined; sends recent history
 *   left_room        – Confirms the user left
 *   new_message      – Broadcast a new persisted message to a room
 *   user_joined      – Notify room that a user connected
 *   user_left        – Notify room that a user disconnected
 *   user_typing      – Broadcast typing indicator
 *   user_stop_typing – Broadcast stop-typing indicator
 *   error            – Sends a structured error back to the emitting socket
 */

const Message = require('../models/Message');

// How many historical messages to send when a user joins a room
const HISTORY_LIMIT = 50;

// In-memory map of socketId → { username, rooms: Set }
// For production, use Redis to support multiple server instances.
const connectedUsers = new Map();

/**
 * Register all chat event handlers for a single socket connection.
 *
 * @param {import('socket.io').Socket} socket
 * @param {import('socket.io').Server} io
 */
const registerChatHandlers = (socket, io) => {
  const { username } = socket.user; // injected by auth middleware in index.js

  // Track this connection
  connectedUsers.set(socket.id, { username, rooms: new Set() });
  console.log(`[Socket] Connected: ${username} (${socket.id})`);

  // ── join_room ─────────────────────────────────────────────────────────────
  socket.on('join_room', async ({ room } = {}) => {
    try {
      if (!room || typeof room !== 'string') {
        return socket.emit('error', { message: 'Room name is required.' });
      }

      const roomName = room.trim().toLowerCase();

      // Guard: user is already in this room
      const userData = connectedUsers.get(socket.id);
      if (userData.rooms.has(roomName)) {
        return socket.emit('error', { message: `Already in room "${roomName}".` });
      }

      // Join Socket.io room
      await socket.join(roomName);
      userData.rooms.add(roomName);

      // Fetch recent history for this room
      const history = await Message.find({ room: roomName })
        .sort({ createdAt: -1 })
        .limit(HISTORY_LIMIT)
        .lean();

      history.reverse(); // oldest → newest

      socket.emit('joined_room', { room: roomName, history });

      // Notify other members
      socket.to(roomName).emit('user_joined', {
        room: roomName,
        username,
        timestamp: new Date(),
      });

      console.log(`[Socket] ${username} joined room: ${roomName}`);
    } catch (err) {
      console.error('[Socket] join_room error:', err);
      socket.emit('error', { message: 'Failed to join room.' });
    }
  });

  // ── leave_room ────────────────────────────────────────────────────────────
  socket.on('leave_room', ({ room } = {}) => {
    try {
      if (!room) return socket.emit('error', { message: 'Room name is required.' });

      const roomName = room.trim().toLowerCase();
      const userData = connectedUsers.get(socket.id);

      if (!userData.rooms.has(roomName)) {
        return socket.emit('error', { message: `Not in room "${roomName}".` });
      }

      socket.leave(roomName);
      userData.rooms.delete(roomName);

      socket.emit('left_room', { room: roomName });
      socket.to(roomName).emit('user_left', {
        room: roomName,
        username,
        timestamp: new Date(),
      });

      console.log(`[Socket] ${username} left room: ${roomName}`);
    } catch (err) {
      console.error('[Socket] leave_room error:', err);
      socket.emit('error', { message: 'Failed to leave room.' });
    }
  });

  // ── send_message ──────────────────────────────────────────────────────────
  socket.on('send_message', async ({ room, content } = {}) => {
    try {
      // Validate inputs
      if (!room || typeof room !== 'string') {
        return socket.emit('error', { message: 'Room name is required.' });
      }
      if (!content || typeof content !== 'string' || !content.trim()) {
        return socket.emit('error', { message: 'Message content cannot be empty.' });
      }
      if (content.trim().length > 2000) {
        return socket.emit('error', { message: 'Message exceeds 2000 characters.' });
      }

      const roomName = room.trim().toLowerCase();

      // Guard: sender must be in the room
      const userData = connectedUsers.get(socket.id);
      if (!userData.rooms.has(roomName)) {
        return socket.emit('error', {
          message: `You are not in room "${roomName}". Join it first.`,
        });
      }

      // Persist to MongoDB
      const message = await Message.create({
        room: roomName,
        author: username,
        authorId: socket.user.id,
        content: content.trim(),
      });

      // Broadcast to everyone in the room (including sender)
      const payload = {
        _id: message._id,
        room: roomName,
        author: message.author,
        content: message.content,
        createdAt: message.createdAt,
      };

      io.to(roomName).emit('new_message', payload);

      console.log(`[Socket] Message in "${roomName}" from ${username}: ${message.content.slice(0, 60)}`);
    } catch (err) {
      console.error('[Socket] send_message error:', err);
      socket.emit('error', { message: 'Failed to send message.' });
    }
  });

  // ── typing indicators (not persisted) ────────────────────────────────────
  socket.on('typing', ({ room } = {}) => {
    if (!room) return;
    socket.to(room.trim().toLowerCase()).emit('user_typing', { room, username });
  });

  socket.on('stop_typing', ({ room } = {}) => {
    if (!room) return;
    socket.to(room.trim().toLowerCase()).emit('user_stop_typing', { room, username });
  });

  // ── disconnect ────────────────────────────────────────────────────────────
  socket.on('disconnect', (reason) => {
    const userData = connectedUsers.get(socket.id);
    if (!userData) return;

    // Notify all rooms this user was in
    userData.rooms.forEach((roomName) => {
      socket.to(roomName).emit('user_left', {
        room: roomName,
        username,
        timestamp: new Date(),
      });
    });

    connectedUsers.delete(socket.id);
    console.log(`[Socket] Disconnected: ${username} (${socket.id}) — reason: ${reason}`);
  });
};

module.exports = { registerChatHandlers };
