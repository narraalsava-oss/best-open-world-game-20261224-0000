// input.js — keyboard + mouse state. Drag or pointer-lock to orbit the camera,
// wheel to zoom. Keys are read as a set so chords (sprint + jump) just work.
export const keys = new Set();
export const mouse = { yaw: 0.6, pitch: 0.34, dist: 11, dragging: false, locked: false };

export function initInput(canvas, onKey) {
  addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  let lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', (e) => { mouse.dragging = true; lastX = e.clientX; lastY = e.clientY; });
  addEventListener('pointerup', () => { mouse.dragging = false; });
  addEventListener('pointermove', (e) => {
    if (mouse.locked) {
      mouse.yaw -= e.movementX * 0.0026;
      mouse.pitch = Math.min(1.25, Math.max(-0.32, mouse.pitch + e.movementY * 0.0022));
    } else if (mouse.dragging) {
      mouse.yaw -= (e.clientX - lastX) * 0.005;
      mouse.pitch = Math.min(1.25, Math.max(-0.32, mouse.pitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
    }
  });
  addEventListener('wheel', (e) => {
    mouse.dist = Math.min(26, Math.max(5.5, mouse.dist + Math.sign(e.deltaY) * 1.6));
  }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    mouse.locked = document.pointerLockElement === canvas;
  });
}
export const down = (...codes) => codes.some(c => keys.has(c));
