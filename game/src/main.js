// Ember Clash: boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, game over (match end).
// ?seed=N fixes the scene. ?shot=start|play|special|end stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.resetMatch();
    screen = SCREEN_PLAY;
    announce('Round 1. Ash versus Breeze. Fight!');
  }

  function handleClick() {
    const c = input.takeClick();
    if (!c) return false;
    // START button on the title screen, RESTART on the over screen.
    if (screen === SCREEN_TITLE && c.x >= 540 && c.x <= 740 && c.y >= 510 && c.y <= 566) { startGame(); return true; }
    if (screen === SCREEN_OVER && c.x >= 520 && c.x <= 760 && c.y >= 460 && c.y <= 516) { startGame(); return true; }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicked = handleClick();
    if (clicked) return;
    if ((actions & ACTION_CONFIRM) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if ((actions & ACTION_PAUSE) && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if ((actions & ACTION_PAUSE) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    else if ((actions & ACTION_RESTART) && screen !== SCREEN_TITLE) { world.resetMatch(); screen = SCREEN_PLAY; announce('Round restarted.'); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      const [inA, inB] = input.read();
      while (accumulator >= STEP) {
        world.step(STEP, inA, inB);
        accumulator -= STEP;
        if (world.state.phase === 'matchEnd') { screen = SCREEN_OVER; announce(world.state.announcement); break; }
      }
      if (world.state.phase === 'roundEnd') { /* banner shows; next round auto-starts */ }
    } else {
      accumulator = 0;
      input.flushEdges();
    }
    renderer.draw(world.state, screen);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
