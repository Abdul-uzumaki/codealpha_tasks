/**
 * Real-Time Video Conferencing Backend Server
 * 
 * This server handles:
 * - Socket.IO signaling for WebRTC connections
 * - Room management (in-memory)
 * - User session tracking
 * - File sharing coordination
 * - Whiteboard state synchronization
 */

const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Configure Socket.IO with CORS
const io = socketIO(server, {
  cors: {
    origin: "http://localhost:3000", // React app URL
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// ============================================
// IN-MEMORY DATA STRUCTURES (No Database)
// ============================================

/**
 * rooms Map structure:
 * {
 *   roomId: {
 *     users: Map<socketId, { username, socketId, peerId }>,
 *     whiteboardState: Array of drawing commands,
 *     createdAt: timestamp
 *   }
 * }
 */
const rooms = new Map();

/**
 * socketToRoom Map structure:
 * Maps socket IDs to room IDs for quick lookup
 * socketId -> roomId
 */
const socketToRoom = new Map();

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Get or create a room
 * @param {string} roomId - The room identifier
 * @returns {object} Room object
 */
function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      users: new Map(),
      whiteboardState: [],
      createdAt: Date.now()
    });
  }
  return rooms.get(roomId);
}

/**
 * Get all users in a room except the specified socket
 * @param {string} roomId - Room identifier
 * @param {string} excludeSocketId - Socket ID to exclude
 * @returns {Array} Array of user objects
 */
function getRoomUsers(roomId, excludeSocketId = null) {
  const room = rooms.get(roomId);
  if (!room) return [];
  
  return Array.from(room.users.values()).filter(
    user => user.socketId !== excludeSocketId
  );
}

/**
 * Remove user from room and clean up empty rooms
 * @param {string} socketId - Socket ID of user to remove
 */
function removeUserFromRoom(socketId) {
  const roomId = socketToRoom.get(socketId);
  if (!roomId) return;
  
  const room = rooms.get(roomId);
  if (room) {
    room.users.delete(socketId);
    
    // Clean up empty rooms after 5 minutes
    if (room.users.size === 0) {
      setTimeout(() => {
        const currentRoom = rooms.get(roomId);
        if (currentRoom && currentRoom.users.size === 0) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted (empty)`);
        }
      }, 5 * 60 * 1000); // 5 minutes
    }
  }
  
  socketToRoom.delete(socketId);
}

// ============================================
// SOCKET.IO EVENT HANDLERS
// ============================================

io.on('connection', (socket) => {
  console.log(`New connection: ${socket.id}`);
  
  /**
   * JOIN ROOM EVENT
   * User joins a room with username
   */
  socket.on('join-room', ({ roomId, username }) => {
    try {
      console.log(`${username} (${socket.id}) joining room: ${roomId}`);
      
      // Get or create room
      const room = getOrCreateRoom(roomId);
      
      // Add user to room
      const userData = {
        socketId: socket.id,
        username,
        peerId: socket.id // Using socket ID as peer ID for simplicity
      };
      
      room.users.set(socket.id, userData);
      socketToRoom.set(socket.id, roomId);
      
      // Join socket.io room
      socket.join(roomId);
      
      // Get other users in room
      const otherUsers = getRoomUsers(roomId, socket.id);
      
      // Send current users to the new user
      socket.emit('room-users', otherUsers);
      
      // Send whiteboard state to new user
      socket.emit('whiteboard-state', room.whiteboardState);
      
      // Notify other users about new user
      socket.to(roomId).emit('user-joined', userData);
      
      console.log(`Room ${roomId} now has ${room.users.size} users`);
      
    } catch (error) {
      console.error('Error joining room:', error);
      socket.emit('error', { message: 'Failed to join room' });
    }
  });
  
  /**
   * WEBRTC SIGNALING EVENTS
   * These events facilitate peer-to-peer connection setup
   */
  
  // Sending offer to establish connection
  socket.on('offer', ({ offer, to }) => {
    console.log(`Offer from ${socket.id} to ${to}`);
    io.to(to).emit('offer', {
      offer,
      from: socket.id,
      username: socketToRoom.has(socket.id) ? 
        rooms.get(socketToRoom.get(socket.id))?.users.get(socket.id)?.username : 
        'Unknown'
    });
  });
  
  // Sending answer to complete connection
  socket.on('answer', ({ answer, to }) => {
    console.log(`Answer from ${socket.id} to ${to}`);
    io.to(to).emit('answer', {
      answer,
      from: socket.id
    });
  });
  
  // Sending ICE candidates for NAT traversal
  socket.on('ice-candidate', ({ candidate, to }) => {
    io.to(to).emit('ice-candidate', {
      candidate,
      from: socket.id
    });
  });
  
  /**
   * WHITEBOARD EVENTS
   * Synchronize drawing actions across users
   */
  
  socket.on('whiteboard-draw', (drawData) => {
    const roomId = socketToRoom.get(socket.id);
    if (!roomId) return;
    
    const room = rooms.get(roomId);
    if (room) {
      // Store drawing command in room state
      room.whiteboardState.push(drawData);
      
      // Broadcast to other users in room
      socket.to(roomId).emit('whiteboard-draw', drawData);
    }
  });
  
  socket.on('whiteboard-clear', () => {
    const roomId = socketToRoom.get(socket.id);
    if (!roomId) return;
    
    const room = rooms.get(roomId);
    if (room) {
      // Clear whiteboard state
      room.whiteboardState = [];
      
      // Broadcast clear to other users
      socket.to(roomId).emit('whiteboard-clear');
    }
  });
  
  /**
   * FILE SHARING EVENTS
   * Coordinate file transfers between peers
   */
  
  socket.on('file-offer', ({ fileName, fileSize, to }) => {
    console.log(`File offer: ${fileName} from ${socket.id} to ${to}`);
    
    const roomId = socketToRoom.get(socket.id);
    const room = rooms.get(roomId);
    const senderUsername = room?.users.get(socket.id)?.username || 'Unknown';
    
    io.to(to).emit('file-offer', {
      fileName,
      fileSize,
      from: socket.id,
      senderUsername
    });
  });
  
  socket.on('file-accept', ({ to }) => {
    console.log(`File accepted by ${socket.id}, notifying ${to}`);
    io.to(to).emit('file-accept', { from: socket.id });
  });
  
  socket.on('file-chunk', ({ chunk, to, fileName }) => {
    io.to(to).emit('file-chunk', {
      chunk,
      from: socket.id,
      fileName
    });
  });
  
  socket.on('file-complete', ({ to, fileName }) => {
    console.log(`File transfer complete: ${fileName}`);
    io.to(to).emit('file-complete', {
      from: socket.id,
      fileName
    });
  });
  
  /**
   * SCREEN SHARING EVENTS
   */
  
  socket.on('start-screen-share', () => {
    const roomId = socketToRoom.get(socket.id);
    if (!roomId) return;
    
    socket.to(roomId).emit('user-screen-share', {
      userId: socket.id,
      isSharing: true
    });
  });
  
  socket.on('stop-screen-share', () => {
    const roomId = socketToRoom.get(socket.id);
    if (!roomId) return;
    
    socket.to(roomId).emit('user-screen-share', {
      userId: socket.id,
      isSharing: false
    });
  });
  
  /**
   * DISCONNECT EVENT
   * Clean up when user leaves
   */
  
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    
    const roomId = socketToRoom.get(socket.id);
    if (roomId) {
      // Notify other users
      socket.to(roomId).emit('user-left', {
        socketId: socket.id
      });
      
      // Remove user from room
      removeUserFromRoom(socket.id);
      
      console.log(`User removed from room ${roomId}`);
    }
  });
  
  /**
   * CHAT MESSAGES (bonus feature)
   */
  
  socket.on('chat-message', (message) => {
    const roomId = socketToRoom.get(socket.id);
    if (!roomId) return;
    
    const room = rooms.get(roomId);
    const username = room?.users.get(socket.id)?.username || 'Unknown';
    
    // Broadcast message to room
    io.to(roomId).emit('chat-message', {
      username,
      message,
      timestamp: Date.now(),
      socketId: socket.id
    });
  });
});

// ============================================
// REST API ENDPOINTS (Optional)
// ============================================

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    activeRooms: rooms.size,
    timestamp: Date.now()
  });
});

// Get room info
app.get('/api/room/:roomId', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  
  res.json({
    roomId,
    userCount: room.users.size,
    users: Array.from(room.users.values()).map(u => ({
      username: u.username,
      socketId: u.socketId
    }))
  });
});

// ============================================
// SERVER STARTUP
// ============================================

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║   Video Conferencing Server Running      ║
║   Port: ${PORT}                             ║
║   Socket.IO: Enabled                     ║
║   WebRTC Signaling: Ready                ║
╚═══════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});