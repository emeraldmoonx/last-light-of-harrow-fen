// Keyboard and pointer input: held keys steer, one-shot presses are queued as bit flags so a
// press between two frames is never lost, and the pointer gives both aim and the build cursor.

export const ACTION_CONFIRM = 1;
export const ACTION_GATHER = 2;
export const ACTION_STRIKE = 4;
export const ACTION_CRAFT = 8;
export const ACTION_BUILD = 16;
export const ACTION_PAUSE = 32;
export const ACTION_USE_1 = 64;
export const ACTION_USE_2 = 128;
export const ACTION_REST = 256;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SHIFT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false, sprint: false };
  let actions = 0;
  const pointer = { x: 640, y: 360, down: false, clicked: false };

  function keyDown(event) {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (SHIFT.has(event.code)) held.sprint = true;
    else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_STRIKE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_BUILD;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_CRAFT;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_REST;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_USE_1;
    } else if (event.code === 'KeyG') {
      if (!event.repeat) actions |= ACTION_USE_2;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  }

  function keyUp(event) {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (SHIFT.has(event.code)) held.sprint = false;
  }

  function track(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
    held.sprint = false;
  });
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerdown', (event) => {
    track(event);
    pointer.down = true;
    pointer.clicked = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  return {
    held,
    pointer,
    /** -1, 0 or 1 on each axis, so walking diagonally is no faster than walking straight. */
    axis() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const clicked = pointer.clicked;
      pointer.clicked = false;
      return clicked;
    },
  };
}
