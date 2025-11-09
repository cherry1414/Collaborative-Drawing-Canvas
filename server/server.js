const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Rooms } = require('./rooms');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const rooms = new Rooms();

// Serve client
app.use(express.static(path.join(__dirname, '..', 'client')));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, '..', 'client', 'index.html')));

// Color palette for users
const PALETTE = ['#f43f5e','#fb7185','#f59e0b','#84cc16','#10b981','#06b6d4','#3b82f6','#8b5cf6','#ec4899'];
function pickColor(i){ return PALETTE[i % PALETTE.length]; }

io.on('connection', (socket) => {
  const roomId = socket.handshake.query.roomId || 'default';
  const room = rooms.get(roomId);
  socket.join(roomId);

  const user = {
    id: socket.id,
    name: `User-${socket.id.slice(0,4)}`,
    color: pickColor(room.users.size),
  };
  room.users.set(socket.id, user);

  // Send snapshot + presence to newcomer
  socket.emit('snapshot', room.state.snapshot());
  io.to(roomId).emit('presence', rooms.presencePayload(room));

  // RTT ping/pong
  socket.on('ping2', () => socket.emit('pong2'));

  // Cursor sharing
  socket.on('cursor', ({x,y}) => {
    socket.to(roomId).emit('cursor', { id: user.id, x, y, color: user.color, name: user.name });
  });

  // Realtime previews (not committed)
  socket.on('preview', (p) => {
    socket.to(roomId).emit('preview', { ...p, userId: user.id, color: p.type==='erase'? undefined : user.color });
  });

  // Commit a stroke to state and broadcast append
  socket.on('stroke', (stroke) => {
    // Normalize op
    const base = {
      type: stroke.type === 'erase' ? 'erase' : 'stroke',
      color: stroke.type==='erase' ? '#000000' : stroke.color,
      size: Math.max(1, Math.min(64, stroke.size|0)),
      points: (stroke.points||[]).map(p => ({ x: Math.max(0, p.x), y: Math.max(0, p.y) }))
    };
    const op = room.state.appendOp(base, user.id);
    io.to(roomId).emit('op', { kind: 'append', data: op });
  });

  socket.on('undo', () => {
    const active = room.state.undo();
    if (active) io.to(roomId).emit('op', { kind: 'state', activeOps: active });
  });

  socket.on('redo', () => {
    const active = room.state.redo();
    if (active) io.to(roomId).emit('op', { kind: 'state', activeOps: active });
  });

  socket.on('disconnect', () => {
    room.users.delete(socket.id);
    io.to(roomId).emit('presence', rooms.presencePayload(room));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
