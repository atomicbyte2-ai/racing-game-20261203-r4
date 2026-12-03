// Keyboard and mouse state. The game reads this, never the events directly,
// so scripted inputs (screenshots, playtests) drive the same code path.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // codes pressed since the last menu poll (survives a quick tap)
    mouseX: 0,
    mouseY: 0,
    clicked: false, // set on mousedown, consumed by the menu layer
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
    updateDerived(input);
  };
  const up = (e) => {
    input.keys.delete(e.code);
    updateDerived(input);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.keys.clear();
    updateDerived(input);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
  });
}

function updateDerived(input) {
  const k = input.keys;
  input.up = k.has('ArrowUp') || k.has('KeyW');
  input.down = k.has('ArrowDown') || k.has('KeyS');
  input.left = k.has('ArrowLeft') || k.has('KeyA');
  input.right = k.has('ArrowRight') || k.has('KeyD');
  input.handbrake = k.has('Space');
}

// Driving input for one car from the live keyboard.
export function drivingInput(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
  };
}

export function pressedKey(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

// Drop unhandled presses at the end of each frame so a tap is seen once.
export function clearPressed(input) {
  input.pressed.clear();
}
