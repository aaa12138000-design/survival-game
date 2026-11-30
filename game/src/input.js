// Keyboard + mouse input for Emberwood Vale.
// Keeps one live snapshot of keys and pointer position in canvas space,
// plus a small queue of "pressed" events the game loop drains each tick
// so a tap is never missed between frames.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: [], // key strings pressed since last drain
    mouse: { x: 640, y: 360, down: false, clicked: false, clickX: 0, clickY: 0 },
    wheel: 0,
  };

  function toCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy };
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(k);
      input.pressed.push(k);
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys.delete(k);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheel += Math.sign(e.deltaY);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

// Drain the pressed-key queue; returns the keys pressed since last call.
export function drainPressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

// Drain a single mouse click (true once per click).
export function drainClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}

// True while any of the given keys is held.
export function keyDown(input, ...keys) {
  return keys.some((k) => input.keys.has(k));
}
