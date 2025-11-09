# Architecture

## Data Flow Diagram

User input → **client** (preview) → Socket.IO `preview` → peers render transient path

On stroke end → **client** sends `stroke` (points, tool, color, size) → **server** appends op → broadcasts `op:{append}` → clients draw incrementally

Undo/redo → **client** sends `undo`/`redo` → **server** updates stacks → broadcasts `op:{state, activeOps}` → clients clear+replay

Live cursors → `cursor` → peers draw name+dot at position (throttled)

## WebSocket Protocol

- `snapshot`: `{ activeOps: [Op] }` (sent on join)
- `preview`: `{ userId?, type:'stroke'|'erase', color?, size, points:[{x,y}] }` (ephemeral)
- `stroke`: same shape as preview, but committed
- `op`: one of
  - `{ kind:'append', data: Op }`
  - `{ kind:'state', activeOps: [Op] }`
- `cursor`: `{ x, y }`
- `presence`: `{ users:[{id,name,color}] }`
- `ping2`/`pong2`: RTT measurement

**Op**:
```ts
{
  id: string;
  userId: string;
  type: 'stroke' | 'erase';
  color: string;      // ignored for erase when rendering
  size: number;       // px
  points: {x:number,y:number}[];
}
```

## Global Undo/Redo Strategy

- The server holds the **source of truth**: `activeOps[]` and `undoStack[]`.
- **Undo** pops the latest operation from `activeOps` (regardless of author) and pushes it onto `undoStack`.
- **Redo** pops from `undoStack` back to `activeOps`.
- After undo/redo, the server emits `op:{state, activeOps}`; clients clear their canvas and **replay** `activeOps` in order, guaranteeing consistency.
- This models a room-wide timeline. If you prefer per-user undo, switch to filtering by `userId`.

## Performance Decisions

- **Preview streaming**: previews are sent every ~16ms while drawing for smoothness without saturating the network.
- **Quadratic smoothing**: converting raw points to quadratic curves reduces vertex count and produces smooth strokes.
- **Incremental draw**: on `append`, clients draw only that op; full replay is reserved for undo/redo.
- **Device-pixel scaling**: canvas size matches CSS size × DPR to avoid blur.

Potential future optimizations:
- Periodic **snapshots** (PNG or serialized tiles) to bound replay cost.
- **Spatial tiling** to redraw only impacted tiles on undo/redo.

## Conflict Resolution

- Because raster order matters, the server’s append order defines the canonical layering (total order per room).
- Eraser uses `destination-out`, so erasing after another user’s stroke will remove those pixels; undo/redo restores by timeline.
- Client-side prediction: local previews draw immediately; if the server rejects/changes anything (not implemented here), clients would reconcile on the next `state` push.
