// Ember Clash: screenshot scenes behind ?shot=start|play|special|end.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a scripted autopilot, so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Drive a fighter toward the foe and attack when in range; special when ready and close. */
function autopilot(world, idx, useSpecial) {
  const f = world.state.fighters[idx];
  const foe = world.state.fighters[1 - idx];
  const gap = Math.abs(foe.x - f.x);
  const input = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  if (f.state === 'punch' || f.state === 'kick' || f.state === 'special' || f.state === 'hit' || f.state === 'ko') return input;
  const dir = foe.x > f.x ? 1 : -1;
  if (gap > 150) { if (dir < 0) input.left = true; else input.right = true; }
  else if (useSpecial && f.cooldown <= 0 && gap > 90) input.special = true;
  else if (gap <= 78) input.punch = true;
  else if (gap <= 118) input.kick = true;
  else if (dir < 0) input.left = true; else input.right = true;
  return input;
}

function runSteps(world, seconds, special) {
  const n = Math.round(seconds / SAMPLE);
  for (let i = 0; i < n; i += 1) {
    if (world.state.phase !== 'fight') break;
    world.step(SAMPLE, autopilot(world, 0, special), autopilot(world, 1, special));
  }
}

/**
 * Stage `world` to the named scene and return the screen to draw.
 * start: title screen over an idle arena. play: mid-fight, both trading blows.
 * special: Ash mid Ember Dash, Breeze about to be hit. end: a KO, winner shown.
 */
export function stageShot(name, world) {
  world.resetMatch();
  if (name === 'special') {
    runSteps(world, 3.5, true);
    // Force the special moment: put Ash in his dash, Breeze in range.
    const [a, b] = world.state.fighters;
    a.x = b.x - 150; a.facing = 1; b.facing = -1;
    a.state = 'special'; a.move = 'special'; a.stateT = 0.19; a.hitDone = false;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    runSteps(world, 7, true);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Weaken Breeze so the scripted fight ends in a KO within the limit.
    world.state.fighters[1].hp = 14;
    runSteps(world, 30, true);
    if (world.state.phase === 'fight') {
      world.state.fighters[1].hp = 0;
      world.step(SAMPLE, { left: false, right: false, jump: false, block: false, punch: true, kick: false, special: false }, { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false });
    }
    // Let the KO settle, then force the match-end screen for the shot.
    world.state.phase = 'matchEnd'; world.state.winner = 0;
    world.state.round = 2;
    world.state.fighters[0].wins = 2; world.state.fighters[1].wins = 0;
    world.state.fighters[1].state = 'ko';
    world.state.announcement = 'ASH WINS THE MATCH!';
    return { screen: SCREEN_OVER };
  }
  // Title scene: fresh arena, full health, timer at 60 — no steps run, so
  // nothing has fought yet and the fighters stand at their start spots.
  return { screen: SCREEN_TITLE };
}
