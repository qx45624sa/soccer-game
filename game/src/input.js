// Sunset Strikers — input.js
// One job: read the keyboard and the mouse and hand the game one clean
// input snapshot per frame. WASD or arrows move, Shift sprints, Space or J
// passes, K shoots, P pauses, R restarts, M mutes. A mouse click on the pitch
// passes toward that spot (Shift-click shoots there); the PASS / SHOOT /
// SPRINT buttons on screen do the same for mouse-only play.

export function createInput(canvas) {
  const keys = new Set();
  const pointer = { x: 0, y: 0, inside: false };
  // Edge-triggered actions, consumed once per frame by the game.
  const pressed = new Set();
  let click = null;       // { x, y, shoot } set on a pitch click, read once
  let buttonAction = null; // 'pass' | 'shoot' | 'sprint' from an on-screen button

  const KEY_ALIASES = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'pass', KeyJ: 'pass',
    KeyK: 'shoot', KeyX: 'shoot',
    Enter: 'confirm', NumpadEnter: 'confirm',
    KeyP: 'pause', Escape: 'pause',
    KeyR: 'restart',
    KeyM: 'mute',
  };

  function onKeyDown(event) {
    const action = KEY_ALIASES[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'pass'].includes(action)) event.preventDefault();
    if (!event.repeat) pressed.add(action);
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = KEY_ALIASES[event.code];
    if (action) keys.delete(action);
  }

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    pointer.x = (event.clientX - rect.left) * scaleX;
    pointer.y = (event.clientY - rect.top) * scaleY;
    pointer.inside = true;
  }

  function onPointerDown(event) {
    updatePointer(event);
    click = { x: pointer.x, y: pointer.y, shoot: keys.has('sprint') };
  }

  function onPointerMove(event) {
    updatePointer(event);
  }

  function onPointerLeave() {
    pointer.inside = false;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);

  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  return {
    pointer,
    moveVector,
    isSprinting() {
      return keys.has('sprint') || buttonAction === 'sprint';
    },
    /** True once for the frame the key or button went down. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** A pitch click since the last frame, or null. Buttons are handled by the game. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Called by the game's on-screen buttons. */
    pressButton(action) {
      buttonAction = action;
      pressed.add(action);
    },
    releaseButton() {
      buttonAction = null;
    },
    /** End-of-frame housekeeping: edge triggers live for exactly one frame. */
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    },
  };
}
