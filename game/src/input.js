// Ember Clash: keyboard and mouse input. Two players share one keyboard.
// Player 1: A/D move, W jump, S block, F punch, G kick, H special.
// Player 2: arrows move/jump/block, Comma punch, Period kick, Slash special.
// Enter starts, P pauses, R restarts the round. Clicking START / RESTART works too.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const P1 = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' };
const P2 = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' };

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  let click = null;

  function onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP') actions |= ACTION_PAUSE;
    if (e.code === 'KeyR') actions |= ACTION_RESTART;
  }
  function onKeyUp(e) { held.delete(e.code); }
  function onClick(e) {
    const r = canvas.getBoundingClientRect();
    click = { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  function read(map) {
    const edge = (code) => { const hit = pressed.has(code); if (hit) pressed.delete(code); return hit; };
    return {
      left: held.has(map.left), right: held.has(map.right),
      jump: edge(map.jump), block: held.has(map.block),
      punch: edge(map.punch), kick: edge(map.kick), special: edge(map.special),
    };
  }
  return {
    read() { return [read(P1), read(P2)]; },
    takeActions() { const a = actions; actions = 0; return a; },
    takeClick() { const c = click; click = null; return c; },
    flushEdges() { pressed.clear(); },
  };
}
