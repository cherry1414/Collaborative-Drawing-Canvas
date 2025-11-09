export function connectWS(roomId, handlers) {
  const socket = io({ query: { roomId } });

  // RTT ping
  let lastPing = 0;
  setInterval(() => { lastPing = performance.now(); socket.emit('ping2'); }, 2000);

  socket.on('pong2', () => {
    const rtt = Math.round(performance.now() - lastPing);
    handlers.onLatency?.(rtt);
  });

  socket.on('snapshot', (snapshot) => handlers.onSnapshot?.(snapshot));
  socket.on('op', (op) => handlers.onOp?.(op));
  socket.on('preview', (p) => handlers.onPreview?.(p));
  socket.on('presence', (p) => handlers.onPresence?.(p));
  socket.on('cursor', (c) => handlers.onCursor?.(c));

  return {
    emit(type, payload) {
      socket.emit(type, payload);
    }
  }
}
