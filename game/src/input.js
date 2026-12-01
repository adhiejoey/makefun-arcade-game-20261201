// VOID SALVAGE — input.js
// Keyboard + mouse only. Edge-triggered pressed() vs held state. No gameplay here.
export function createInput(canvas) {
  const keys = new Set();
  const pressedKeys = new Set();
  const mouse = { x: 0.5, y: 0.5, down: false, clicked: false, moved: false };
  let anyKey = false;

  function keyName(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return k === ' ' ? 'space' : k;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) || k === 'space') {
      e.preventDefault();
    }
    if (!keys.has(k)) pressedKeys.add(k);
    keys.add(k);
    anyKey = true;
  }
  function onKeyUp(e) { keys.delete(keyName(e)); }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / Math.max(r.width, 1);
    mouse.y = (e.clientY - r.top) / Math.max(r.height, 1);
    mouse.moved = true;
  }
  function onMouseDown(e) {
    if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
  }
  function onMouseUp(e) { if (e.button === 0) mouse.down = false; }
  function onBlur() { keys.clear(); mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    held(k) { return keys.has(k); },
    pressed(k) { return pressedKeys.has(k); },
    // True if any key was pressed since the last poll.
    anyPressed() { return anyKey; },
    axisX() {
      let x = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      return x;
    },
    axisY() {
      let y = 0;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return y;
    },
    mouse,
    // Called once per frame by the composer; clears edge state.
    poll() {
      pressedKeys.clear();
      mouse.clicked = false;
      anyKey = false;
    },
  };
}
