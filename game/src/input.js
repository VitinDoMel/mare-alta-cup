// Keyboard and mouse state, read once per simulation step: held keys, fresh presses and
// releases, the movement axis, and the cursor with how long each button has been held.

const ACTIONS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pass: ['KeyJ'],
  through: ['KeyK'],
  shoot: ['Space'],
  press: ['KeyL'],
  pause: ['KeyP', 'Escape'],
  start: ['Enter', 'NumpadEnter'],
  mute: ['KeyM'],
};

export function createInput(target) {
  const input = {
    down: new Set(),
    pressed: new Set(),
    released: new Set(),
    mouse: { x: 0, y: 0, active: false, lastMove: -1e9, buttons: [false, false, false], pressed: [false, false, false], released: [false, false, false], heldFor: [0, 0, 0] },
    gesture: false,
  };
  const block = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  window.addEventListener('keydown', (e) => {
    if (block.has(e.code)) e.preventDefault();
    if (!input.down.has(e.code)) input.pressed.add(e.code);
    input.down.add(e.code);
    input.gesture = true;
  });
  window.addEventListener('keyup', (e) => {
    input.down.delete(e.code);
    input.released.add(e.code);
  });
  window.addEventListener('blur', () => input.down.clear());
  target.addEventListener('mousemove', (e) => {
    const r = target.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.lastMove = performance.now();
  });
  target.addEventListener('mousedown', (e) => {
    const b = Math.min(2, e.button);
    input.mouse.buttons[b] = true;
    input.mouse.pressed[b] = true;
    input.mouse.heldFor[b] = 0;
    input.gesture = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => {
    const b = Math.min(2, e.button);
    input.mouse.buttons[b] = false;
    input.mouse.released[b] = true;
  });
  target.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Call after a simulation step has consumed this frame's presses. */
export function endInputStep(input, dt) {
  input.pressed.clear();
  input.released.clear();
  const m = input.mouse;
  for (let b = 0; b < 3; b++) {
    if (m.buttons[b]) m.heldFor[b] += dt;
    m.pressed[b] = false;
    m.released[b] = false;
  }
}

export function refreshMouse(input) {
  input.mouse.active = performance.now() - input.mouse.lastMove < 2500;
}

export const held = (input, action) => ACTIONS[action].some((c) => input.down.has(c));
export const tapped = (input, action) => ACTIONS[action].some((c) => input.pressed.has(c));
export const letGo = (input, action) => ACTIONS[action].some((c) => input.released.has(c));

/** Movement from the keys: +x is screen right (toward the right goal), +y is up the screen. */
export function moveAxis(input) {
  let x = 0;
  let y = 0;
  if (held(input, 'left')) x -= 1;
  if (held(input, 'right')) x += 1;
  if (held(input, 'up')) y += 1;
  if (held(input, 'down')) y -= 1;
  const l = Math.hypot(x, y);
  return l > 0 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
}

/** A blank input for the exhibition match and screenshot scenes. */
export function createIdleInput() {
  return {
    down: new Set(), pressed: new Set(), released: new Set(),
    mouse: { x: 0, y: 0, active: false, lastMove: -1e9, buttons: [false, false, false], pressed: [false, false, false], released: [false, false, false], heldFor: [0, 0, 0] },
    gesture: false,
  };
}
