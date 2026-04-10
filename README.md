# 💬 Real-Time Chat Server

A production-ready real-time chat server built with **Node.js**, **Express**,
**Socket.io**, and **MongoDB**.

---

## Project Structure

```
chat_server/
├── server.js               # Entry point – wires Express, Socket.io, MongoDB
├── config/
│   └── database.js         # Mongoose connection setup
├── models/
│   ├── User.js             # User schema (bcrypt hashed passwords)
│   ├── Message.js          # Message schema (room + author + content)
│   └── Room.js             # Room schema
├── routes/
│   ├── auth.js             # POST /register, POST /login, GET /me
│   ├── messages.js         # GET  /messages/:room (history)
│   └── rooms.js            # GET/POST /rooms
├── sockets/
│   ├── index.js            # Socket.io init + JWT auth middleware
│   └── chatHandler.js      # All real-time event handlers
├── middleware/
│   ├── auth.js             # JWT protect() + verifySocketToken()
│   └── rateLimiter.js      # express-rate-limit configs
├── .env.example            # Environment variable template
├── .gitignore
└── package.json
```

---

## Prerequisites

| Tool | Minimum version |
|------|----------------|
| Node.js | 18.x |
| npm | 9.x |
| MongoDB | 6.x (local) or MongoDB Atlas |

---

## Quickstart

### 1 — Install dependencies

```bash
npm install
```

### 2 — Configure environment variables

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Edit `.env` and set at minimum:

```env
MONGODB_URI=mongodb://localhost:27017/chatdb
JWT_SECRET=<long-random-string>
```

Generate a strong secret quickly with:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 3 — Start MongoDB

If running locally, start MongoDB before the server:
```bash
# macOS (Homebrew)
brew services start mongodb-community

# Windows (run as Administrator)
net start MongoDB

# Linux (systemd)
sudo systemctl start mongod
```

Or use a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and paste
the connection string into `MONGODB_URI`.

### 4 — Start the server

```bash
# Production
node server.js

# Development (auto-restarts on file changes)
npm run dev
```

Expected output:
```
[DB] MongoDB connected: localhost
🚀 Chat server running on http://localhost:3000
   WebSocket endpoint: ws://localhost:3000
   Health check:       http://localhost:3000/health
```

---

## REST API Reference

### Auth

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{ "username": "anna", "password": "secret123" }
```
```json
{
  "message": "Account created successfully.",
  "token": "<JWT>",
  "user": { "id": "...", "username": "anna" }
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{ "username": "anna", "password": "secret123" }
```
```json
{ "token": "<JWT>", "user": { "id": "...", "username": "anna" } }
```

#### Current user
```http
GET /api/auth/me
Authorization: Bearer <JWT>
```

---

### Rooms

```http
# List all rooms
GET /api/rooms
Authorization: Bearer <JWT>

# Create a room
POST /api/rooms
Authorization: Bearer <JWT>
Content-Type: application/json

{ "name": "general", "description": "Main chat room" }

# Get a single room
GET /api/rooms/general
Authorization: Bearer <JWT>
```

---

### Message History

```http
# Fetch last 50 messages in a room
GET /api/messages/general
Authorization: Bearer <JWT>

# Paginate: fetch 20 messages before a timestamp
GET /api/messages/general?limit=20&before=2024-01-15T12:00:00.000Z
Authorization: Bearer <JWT>
```

---

## WebSocket Events

Connect with your JWT:
```js
const socket = io('http://localhost:3000', {
  auth: { token: '<JWT>' }
});
```

### Events you emit (client → server)

| Event | Payload | Description |
|-------|---------|-------------|
| `join_room` | `{ room: "general" }` | Join a chat room |
| `leave_room` | `{ room: "general" }` | Leave a chat room |
| `send_message` | `{ room: "general", content: "Hello!" }` | Send a message |
| `typing` | `{ room: "general" }` | Broadcast typing indicator |
| `stop_typing` | `{ room: "general" }` | Stop typing indicator |

### Events you receive (server → client)

| Event | Payload | Description |
|-------|---------|-------------|
| `joined_room` | `{ room, history[] }` | Confirmed join + message history |
| `left_room` | `{ room }` | Confirmed leave |
| `new_message` | `{ _id, room, author, content, createdAt }` | New message in room |
| `user_joined` | `{ room, username, timestamp }` | Someone joined |
| `user_left` | `{ room, username, timestamp }` | Someone left |
| `user_typing` | `{ room, username }` | Typing indicator |
| `user_stop_typing` | `{ room, username }` | Stopped typing |
| `error` | `{ message }` | Server-side validation error |

---

## Example: Full Flow with curl

```bash
# 1. Register
curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"anna","password":"secret123"}'

# 2. Save the token
TOKEN="<paste token here>"

# 3. Create a room
curl -s -X POST http://localhost:3000/api/rooms \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"general","description":"Main room"}'

# 4. Fetch message history
curl -s http://localhost:3000/api/messages/general \
  -H "Authorization: Bearer $TOKEN"
```

### Example: WebSocket client (Node.js)

```js
const { io } = require('socket.io-client');

const TOKEN = '<your JWT>';
const socket = io('http://localhost:3000', { auth: { token: TOKEN } });

socket.on('connect', () => {
  console.log('Connected:', socket.id);
  socket.emit('join_room', { room: 'general' });
});

socket.on('joined_room', ({ room, history }) => {
  console.log(`Joined ${room}. Last ${history.length} messages:`);
  history.forEach(m => console.log(`  [${m.author}] ${m.content}`));

  // Send a message
  socket.emit('send_message', { room: 'general', content: 'Hello everyone!' });
});

socket.on('new_message', (msg) => {
  console.log(`[${msg.author}] ${msg.content}`);
});

socket.on('error', ({ message }) => {
  console.error('Server error:', message);
});
```

---

## Configuration Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `MONGODB_URI` | — | MongoDB connection string (required) |
| `JWT_SECRET` | — | Secret for signing JWTs (required) |
| `JWT_EXPIRES_IN` | `7d` | JWT lifetime |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window (ms) |
| `RATE_LIMIT_MAX` | `60` | Max requests per window |
| `CORS_ORIGIN` | `*` | Allowed CORS origin(s) |

---

## Production Tips

```bash
# Use PM2 for process management and auto-restart
npm install -g pm2
pm2 start server.js --name chat-server
pm2 save

# Or with multiple workers (note: Socket.io requires sticky sessions with multiple workers)
pm2 start server.js -i max --name chat-server
```

For multi-instance deployments, replace the in-memory `connectedUsers` map
in `sockets/chatHandler.js` with a Redis adapter:

```bash
npm install @socket.io/redis-adapter ioredis
```
