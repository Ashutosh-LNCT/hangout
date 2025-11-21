const Room = require('./models/Room');

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/messages');
const roomRoutes = require('./routes/rooms');
const userRoutes = require('./routes/users');
const accountRoutes = require('./routes/account');
const ChatMessage = require('./models/ChatMessage');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ['GET', 'POST'],
  },
});

// Connect Mongo
connectDB();

// Ensure a default "Hangout" room exists
const ensureDefaultRoom = async () => {
  try {
    const existing = await Room.findOne({ slug: 'hangout' });
    if (!existing) {
      await Room.create({
        name: 'Hangout',
        slug: 'hangout',
        createdBy: null,
      });
      console.log('Default room "Hangout" created');
    }
  } catch (err) {
    console.error('Error ensuring default room:', err);
  }
};

ensureDefaultRoom();

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

// REST routes
app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/users', userRoutes);
app.use('/api/account', accountRoutes);

// Socket auth middleware
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error('No token'));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = { id: decoded.id, username: decoded.username };
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

// Rooms / group chat + 1-to-1 chat
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.user.username}`);

  // Join a room (group or DM)
  socket.on('joinRoom', (roomId) => {
    if (!roomId) return;
    console.log(`${socket.user.username} joined room ${roomId}`);
    socket.join(roomId);
  });

  // Send message to a room
  socket.on('sendMessage', async ({ roomId, content }) => {
    try {
      if (!content || !roomId) return;

      const msg = await ChatMessage.create({
        roomId,
        senderId: socket.user.id,
        senderName: socket.user.username,
        content,
      });

      io.to(roomId).emit('newMessage', {
        _id: msg._id,
        roomId: msg.roomId,
        senderId: msg.senderId,
        senderName: msg.senderName,
        content: msg.content,
        createdAt: msg.createdAt,
        updatedAt: msg.updatedAt,
      });
    } catch (err) {
      console.error('sendMessage error:', err);
    }
  });

  // Edit message (only own message)
  socket.on('editMessage', async ({ messageId, newContent }) => {
    try {
      if (!messageId || !newContent?.trim()) return;

      const msg = await ChatMessage.findById(messageId);
      if (!msg) return;

      // Only original sender can edit
      if (msg.senderId.toString() !== socket.user.id) return;

      msg.content = newContent.trim();
      await msg.save();

      io.to(msg.roomId).emit('messageUpdated', {
        _id: msg._id,
        roomId: msg.roomId,
        senderId: msg.senderId,
        senderName: msg.senderName,
        content: msg.content,
        createdAt: msg.createdAt,
        updatedAt: msg.updatedAt,
      });
    } catch (err) {
      console.error('editMessage error:', err);
    }
  });

  // Delete message (only own message)
  socket.on('deleteMessage', async ({ messageId }) => {
    try {
      if (!messageId) return;

      const msg = await ChatMessage.findById(messageId);
      if (!msg) return;

      if (msg.senderId.toString() !== socket.user.id) return;

      const roomId = msg.roomId.toString();
      await msg.deleteOne();

      io.to(roomId).emit('messageDeleted', {
        _id: messageId,
        roomId,
      });
    } catch (err) {
      console.error('deleteMessage error:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.user.username}`);
  });
});

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
