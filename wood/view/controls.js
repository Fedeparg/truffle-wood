// Camera gestures for mouse and touch (DESIGN §33). Babylon keeps only the wheel (zoom); everything else is here:
//  - left-drag (mouse) or one-finger drag (touch): pan over the farm
//  - right-drag, middle-drag, or Shift / Alt / Ctrl / Cmd + left-drag (mouse): turn and tilt the camera
//  - two fingers: pinch to zoom, twist to turn, move both up/down to tilt
//  - a tap / click that barely moved: onTap(x, y) (CSS px relative to the canvas)
export function setupControls(canvas, cam, { onTap, onHover, onOrbit }) {
  const pts = new Map(); // pointerId -> { x, y, x0, y0, t0 }
  let moved = false, multi = false, last2 = null, orbit = false;
  const rel = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const pan = (dx, dy) => {
    const k = 2 * cam.radius * Math.tan(cam.fov / 2) / canvas.clientHeight; // world metres per CSS pixel at the target
    const fx = -Math.cos(cam.alpha), fz = -Math.sin(cam.alpha), rx = -fz, rz = fx, tilt = 1 / Math.max(0.55, Math.cos(cam.beta));
    cam.target.x += (-rx * dx + fx * dy * tilt) * k; cam.target.z += (-rz * dx + fz * dy * tilt) * k;
  };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2 }; };

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button > 2) return;
    const p = rel(e);
    if (e.pointerType === 'mouse') orbit = e.button !== 0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey; pts.set(e.pointerId, { ...p, x0: p.x, y0: p.y, t0: performance.now() });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already gone */ }
    if (pts.size === 1) { moved = false; multi = false; }
    if (pts.size === 2) { multi = true; last2 = two(); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = rel(e), q = pts.get(e.pointerId);
    if (e.pointerType === 'mouse') onHover?.(p.x, p.y);
    if (!q) return;
    const dx = p.x - q.x, dy = p.y - q.y; q.x = p.x; q.y = p.y;
    if (Math.hypot(p.x - q.x0, p.y - q.y0) > (e.pointerType === 'mouse' ? 6 : 10)) moved = true;
    if (pts.size === 1 && moved && !multi) {
      if (orbit) { cam.alpha -= dx * 0.007; cam.beta = Math.max(cam.lowerBetaLimit, Math.min(cam.upperBetaLimit, cam.beta - dy * 0.005)); onOrbit?.(); }
      else pan(dx, dy);
    }
    if (pts.size === 2 && last2) {
      const n = two();
      if (n.d > 0 && last2.d > 0) cam.radius = Math.max(cam.lowerRadiusLimit, Math.min(cam.upperRadiusLimit, cam.radius * last2.d / n.d));
      let da = n.ang - last2.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      cam.alpha -= da;
      cam.beta = Math.max(cam.lowerBetaLimit, Math.min(cam.upperBetaLimit, cam.beta - (n.my - last2.my) * 0.004));
      last2 = n;
    }
  });
  const up = e => {
    const q = pts.get(e.pointerId); if (!q) return;
    pts.delete(e.pointerId);
    if (!moved && !multi && !orbit && pts.size === 0 && e.type === 'pointerup') { const p = rel(e); onTap(p.x, p.y, e.pointerType); }
    if (pts.size < 2) last2 = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') onHover?.(-1, -1); });
}
