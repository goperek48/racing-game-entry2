// Keyboard + on-screen touch/mouse controls.
// Keys: Up/W accelerate, Down/S brake/reverse, Left/Right steer,
// Space handbrake/drift, Enter start, P pause, M mute, R reset to track.
export function createInput() {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    drift: false, enter: false, pause: false, mute: false, reset: false,
  };
  const touch = { up: false, down: false, left: false, right: false };

  function refresh() {
    state.up = keys.has('ArrowUp') || keys.has('KeyW') || touch.up;
    state.down = keys.has('ArrowDown') || keys.has('KeyS') || touch.down;
    state.left = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
    state.right = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
    state.drift = keys.has('Space');
  }

  const keymap = {
    Enter: 'enter', KeyP: 'pause', KeyM: 'mute', KeyR: 'reset',
  };
  const pressed = new Set();
  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (keymap[e.code] && !pressed.has(e.code)) {
      pressed.add(e.code);
      state[keymap[e.code]] = true;
    }
    refresh();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    if (keymap[e.code]) pressed.delete(e.code);
    refresh();
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  return {
    state,
    touch,
    refresh,
    // Edge-triggered actions: consumed by the game loop once read.
    consume(name) {
      const v = state[name];
      state[name] = false;
      return v;
    },
  };
}
