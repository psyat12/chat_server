/**
 * models/Message.js
 *
 * Mongoose schema and model for chat messages.
 * Each message belongs to a room and is authored by a user.
 */

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    room: {
      type: String,
      required: [true, 'Room name is required'],
      trim: true,
      maxlength: [50, 'Room name cannot exceed 50 characters'],
      index: true, // frequently queried, so index it
    },
    author: {
      // Store the username directly so we don't need a join on every read
      type: String,
      required: [true, 'Author is required'],
      trim: true,
    },
    authorId: {
      // Reference to User document for any future relational queries
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
  },
  {
    timestamps: true, // createdAt is used as the message timestamp
  }
);

// ── Compound index for efficient room history queries sorted by time ─────────
messageSchema.index({ room: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
