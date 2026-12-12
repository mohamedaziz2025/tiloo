// Temps réel (Socket.io) : messagerie, alertes, file « À traiter ».
const jwt = require('jsonwebtoken');
const config = require('../config');

let io = null;

function init(server) {
  const { Server } = require('socket.io');
  io = new Server(server, { cors: { origin: '*' }, path: '/socket.io' });
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      socket.data.auth = jwt.verify(token, config.jwtSecret);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', async (socket) => {
    const a = socket.data.auth;
    if (a.kind === 'child') {
      socket.join(`child:${a.sub}`);
    } else {
      socket.join(`user:${a.sub}`);
      if (a.family) socket.join(`family:${a.family}`);
    }
    socket.on('typing', ({ conversation }) => {
      if (conversation) socket.to(`conv:${conversation}`).emit('typing', { conversation, who: a.sub });
    });
    socket.on('join', ({ conversation }) => conversation && socket.join(`conv:${conversation}`));
    socket.on('leave', ({ conversation }) => conversation && socket.leave(`conv:${conversation}`));
  });
  return io;
}

const emit = (room, event, payload) => io && io.to(room).emit(event, payload);
const toFamily = (familyId, event, payload) => emit(`family:${familyId}`, event, payload);
const toChild = (childId, event, payload) => emit(`child:${childId}`, event, payload);
const toUser = (userId, event, payload) => emit(`user:${userId}`, event, payload);

module.exports = { init, emit, toFamily, toChild, toUser };
