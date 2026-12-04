// Input: keyboard and mouse, read as state each frame. Keys are the pilot's
// hands; a mouse click sets a course the ship flies itself. Actions (confirm,
// pause, scan, dock) are edge-triggered and consumed once by takeActions().
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'e' || event.key === 'E') actions |= ACTION_SCAN;
    if (event.key === 'f' || event.key === 'F') actions |= ACTION_DOCK;
  }
  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);

  return {
    /** -1 left, 0 none, 1 right, from A/D or the arrow keys. */
    turn() {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while W, Up or Space is held (Space is thrust only in play). */
    thrust() {
      return keys.has('w') || keys.has('arrowup');
    },
    /** True while S or Down is held. */
    brake() {
      return keys.has('s') || keys.has('arrowdown');
    },
    /** True while E is held: the scan key. */
    scanHeld() {
      return keys.has('e');
    },
    /** Actions pressed since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last mouse click in canvas pixels, consumed once. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
