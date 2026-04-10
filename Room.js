/**
 * models/Room.js
 *
 * Mongoose schema and model for chat rooms.
 * Rooms are created on demand and can optionally be private.
 */

const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room name is required'],
      unique: true,
      trim: true,
      minlength: [1, 'Room name must be at least 1 character'],
      maxlength: [50, 'Room name cannot exceed 50 characters'],
      // Lowercase, alphanumeric + hyphens only (URL-safe)
      match: [/^[a-z0-9-]+$/, 'Room name may only contain lowercase letters, numbers, and hyphens'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
      default: '',
    },
    createdBy: {
      type: String, // username of the creator
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Room', roomSchema);
