# 🖌️ Collaborative Canvas

A vanilla JS + Node.js multi-user drawing app with real-time sync, live cursors, and **global undo/redo**.

## 🚀 Quick Start

```bash
npm install
npm start
# open http://localhost:3000
```

To test multi-user: open the URL in multiple tabs or browsers. Use `?room=alpha` to create/join rooms.

## ✨ Features
- Brush & Eraser, color picker, stroke width
- Real-time previews while drawing (not just after finishing)
- Live cursor indicators with usernames
- Global undo/redo (affects the room’s operation history)
- Presence list (who’s online) with per-user colors

## 🔧 Tech
- Frontend: HTML5 Canvas + vanilla JS
- Transport: WebSockets via Socket.IO
- Backend: Node.js (Express + Socket.IO)

## 🧪 Known Limitations
- Canvas is re-rendered from active operations on undo/redo; for very long sessions, snapshotting/tiling would help.
- Eraser uses `destination-out` (pixel subtract). Overlapping erase+stroke ordering is resolved by server append order.
- No persistence; state is in-memory per server instance.

## ⏱️ Time Spent
- Architecture & state model: ~1.5h
- Client canvas & previews: ~2h
- Server + rooms + presence: ~1h
- Docs & polish: ~45m
