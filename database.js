/**
 * config/database.js
 *
 * Establishes and manages the MongoDB connection via Mongoose.
 * Call connectDB() once at application startup (server.js).
 * The connection is reused by all models automatically.
 */

const mongoose = require('mongoose');

/**
 * Connect to MongoDB using the URI from environment variables.
 * Exits the process on failure so the server never starts in a broken state.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      // Mongoose 7+ no longer needs these flags, but they don't hurt
      serverSelectionTimeoutMS: 5000, // fail fast if mongo is unreachable
    });

    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);

    // Log future connection events
    mongoose.connection.on('disconnected', () =>
      console.warn('[DB] MongoDB disconnected')
    );
    mongoose.connection.on('reconnected', () =>
      console.info('[DB] MongoDB reconnected')
    );
  } catch (err) {
    console.error(`[DB] Connection failed: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
