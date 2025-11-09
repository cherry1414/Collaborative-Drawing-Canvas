// Per-room drawing state with global undo/redo.
// The server is the source of truth; clients re-render from activeOps after any state change.
const { randomUUID } = require('crypto');

class DrawingState {
  constructor(roomId) {
    this.roomId = roomId;
    this.activeOps = [];     // [{ id, type, color, size, points, userId }]
    this.undoStack = [];     // stack of op ids (undone from active)
  }

  snapshot() {
    return { activeOps: this.activeOps };
  }

  appendOp(opBase, userId) {
    const op = { id: randomUUID(), userId, ...opBase };
    this.activeOps.push(op);
    // Clear redo stack when new op arrives
    this.undoStack = [];
    return op;
  }

  undo() {
    if (!this.activeOps.length) return null;
    const popped = this.activeOps.pop();
    this.undoStack.push(popped);
    return this.activeOps;
  }

  redo() {
    if (!this.undoStack.length) return null;
    const redoOp = this.undoStack.pop();
    this.activeOps.push(redoOp);
    return this.activeOps;
  }
}

module.exports = { DrawingState };
