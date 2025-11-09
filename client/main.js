import { connectWS } from './websocket.js';
import { createCanvasController } from './canvas.js';

const params = new URLSearchParams(location.search);
const roomId = params.get('room') || 'default';

const canvasEl = document.getElementById('board');
const cursorsLayer = document.getElementById('cursors');
const usersEl = document.getElementById('users');
const roomLabel = document.getElementById('roomLabel');
roomLabel.textContent = roomId;

const toolSel = document.getElementById('tool');
const colorSel = document.getElementById('color');
const sizeSel = document.getElementById('size');
const undoBtn = document.getElementById('undo');
const redoBtn = document.getElementById('redo');
const latencyEl = document.getElementById('latency');

// Resize canvas to device pixels
function fitCanvas() {
  const rect = canvasEl.getBoundingClientRect();
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvasEl.width = Math.floor(rect.width * dpr);
  canvasEl.height = Math.floor(rect.height * dpr);
}
window.addEventListener('resize', () => { fitCanvas(); controller.redrawAll(); });
fitCanvas();

const controller = createCanvasController(canvasEl, cursorsLayer, () => ({
  tool: toolSel.value,
  color: colorSel.value,
  size: parseInt(sizeSel.value, 10)
}));

const socket = connectWS(roomId, {
  onSnapshot(snapshot) {
    controller.applySnapshot(snapshot);
  },
  onOp(op) {
    controller.applyOp(op);
  },
  onPreview(preview) {
    controller.applyPreview(preview);
  },
  onPresence(p) {
    usersEl.innerHTML = '';
    p.users.forEach(u => {
      const li = document.createElement('li');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = u.color;
      li.appendChild(dot);
      li.appendChild(document.createTextNode(u.name));
      usersEl.appendChild(li);
    });
  },
  onCursor({ id, x, y, color, name }) {
    controller.showCursor(id, x, y, color, name);
  },
  onLatency(ms) {
    latencyEl.textContent = `⏱️ ${ms}ms`;
  }
});

// Hook UI -> actions
undoBtn.onclick = () => socket.emit('undo');
redoBtn.onclick = () => socket.emit('redo');

// Local drawing -> previews and final strokes
controller.onLocalEvents({
  onPreview(preview) { socket.emit('preview', preview); },
  onStrokeCommit(stroke) { socket.emit('stroke', stroke); },
  onCursor(p) { socket.emit('cursor', p); }
});
