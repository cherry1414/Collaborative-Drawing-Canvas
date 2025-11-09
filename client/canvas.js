// Simple path smoothing using quadratic curves; efficient replay renderer.
export function createCanvasController(canvas, cursorsLayer, toolGetter) {
  const ctx = canvas.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // In-memory state for active ops
  let activeOps = []; // [{id, type:'stroke'|'erase', color, size, points:[{x,y}], userId}]
  const previews = new Map(); // userId -> transient path

  const dpr = () => Math.max(1, window.devicePixelRatio || 1);

  function clear() { ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,canvas.width,canvas.height); }

  function drawPath(path, composite='source-over') {
    const scale = dpr();
    ctx.save();
    ctx.globalCompositeOperation = composite;
    ctx.strokeStyle = path.color;
    ctx.lineWidth = (path.size || 4) * scale;
    ctx.beginPath();
    const pts = path.points;
    if (!pts || pts.length === 0) { ctx.restore(); return; }
    ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
    for (let i=1;i<pts.length;i++) {
      const p = pts[i];
      const prev = pts[i-1];
      const mx = (p.x + prev.x)/2 * scale;
      const my = (p.y + prev.y)/2 * scale;
      ctx.quadraticCurveTo(prev.x * scale, prev.y * scale, mx, my);
    }
    ctx.stroke();
    ctx.restore();
  }

  function replayAll() {
    clear();
    for (const op of activeOps) {
      if (op.type === 'stroke') drawPath(op, 'source-over');
      else if (op.type === 'erase') drawPath(op, 'destination-out');
    }
  }

  function applySnapshot(snapshot) {
    activeOps = snapshot.activeOps || [];
    replayAll();
  }

  function applyOp(op) {
    if (op.kind === 'state') { // full state push after undo/redo
      activeOps = op.activeOps;
      replayAll();
      return;
    }
    if (op.kind === 'append') {
      activeOps.push(op.data);
      // draw incrementally
      if (op.data.type === 'stroke') drawPath(op.data, 'source-over');
      else drawPath(op.data, 'destination-out');
    }
  }

  function applyPreview(preview) {
    previews.set(preview.userId, preview);
    // Lightweight overlay render: draw preview on top without altering base
    replayAll();
    for (const p of previews.values()) {
      const composite = p.type === 'erase' ? 'destination-out' : 'source-over';
      drawPath(p, composite);
    }
  }

  // Cursor indicators
  const cursorEls = new Map();
  function showCursor(id, x, y, color, name) {
    let el = cursorEls.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'cursor';
      el.innerHTML = `⬤ <span class="name"></span>`;
      cursorsLayer.appendChild(el);
      cursorEls.set(id, el);
    }
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.querySelector('.name').textContent = name || id;
    el.querySelector('.name').style.borderColor = color;
  }

  // Local input handling
  let drawing = false;
  let points = [];
  let lastPreviewAt = 0;

  function toLocal(evt) {
    const rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function onDown(e) {
    drawing = true; points = []; const p = toLocal(e);
    points.push(p); previewTick();
  }
  function onMove(e) {
    const p = toLocal(e);
    emitCursor(p);
    if (!drawing) return;
    points.push(p);
    const now = performance.now();
    if (now - lastPreviewAt > 16) { previewTick(); lastPreviewAt = now; }
  }
  function onUp() {
    if (!drawing) return;
    drawing = false; commitStroke(); previews.clear(); replayAll();
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointerleave', onUp);

  // Outbound hooks
  let handlers = { onPreview(){}, onStrokeCommit(){}, onCursor(){} };
  function onLocalEvents(h) { handlers = { ...handlers, ...h }; }

  function previewTick() {
    const tool = toolGetter();
    const preview = { userId: 'local', type: tool.tool === 'eraser' ? 'erase' : 'stroke', color: tool.color, size: tool.size, points: points.slice(-32) };
    // draw locally for instant feedback
    applyPreview(preview);
    // Send to peers
    handlers.onPreview({ ...preview, userId: undefined });
  }

  function commitStroke() {
    const tool = toolGetter();
    if (points.length < 2) return;
    const stroke = { type: tool.tool === 'eraser' ? 'erase' : 'stroke', color: tool.color, size: tool.size, points };
    handlers.onStrokeCommit(stroke);
  }

  // throttle cursor broadcast
  let lastCursor = 0;
  function emitCursor(p) {
    const now = performance.now();
    if (now - lastCursor > 33) { lastCursor = now; handlers.onCursor(p); }
  }

  return {
    applySnapshot,
    applyOp,
    applyPreview,
    onLocalEvents,
    showCursor,
    redrawAll: replayAll,
  };
}
