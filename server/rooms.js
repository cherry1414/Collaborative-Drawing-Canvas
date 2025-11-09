const { DrawingState } = require('./drawing-state');

class Rooms {
  constructor() { this.byId = new Map(); }

  get(roomId) {
    if (!this.byId.has(roomId)) this.byId.set(roomId, {
      state: new DrawingState(roomId),
      users: new Map(), // socketId -> { id, name, color }
    });
    return this.byId.get(roomId);
  }

  presencePayload(room) {
    return { users: Array.from(room.users.values()) };
  }
}

module.exports = { Rooms };
