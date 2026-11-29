// Ember Clash: the fight simulation. Pure logic, no drawing and no input
// device knowledge: step(dt, inputA, inputB) advances one fixed step.
// An input is { left, right, jump, block, punch, kick, special } booleans.
// Deterministic: the only randomness is a seeded generator used for sparks.
import { FIELD, FIGHTERS, GRAVITY, JUMP_VELOCITY, MOVES, ROUNDS_TO_WIN, ROUND_SECONDS, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_KO = 2;
export const EVENT_ROUND = 4;
export const EVENT_BLOCK = 8;

/** Mulberry32: a tiny seeded generator, so scripted scenes replay exactly. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFighter(def, x, facing) {
  return {
    def, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: 100, meter: 0, wins: 0,
    state: 'idle', stateT: 0, move: null, hitDone: false,
    cooldown: 0, blocking: false, onGround: true,
    flash: 0, walkPhase: 0,
  };
}

function startMove(f, kind) {
  const m = MOVES[kind];
  f.state = kind; f.move = kind; f.stateT = 0; f.hitDone = false;
  f.vx = f.facing * m.lunge;
}

export function createWorld(random) {
  const state = {
    fighters: [makeFighter(FIGHTERS.ash, 420, 1), makeFighter(FIGHTERS.breeze, 860, -1)],
    timer: ROUND_SECONDS,
    round: 1,
    phase: 'fight', // fight | roundEnd | matchEnd
    phaseT: 0,
    winner: null, // fighter index or null
    roundWinner: null,
    timeWinner: null,
    sparks: [],
    announcement: '',
    announceT: 0,
    seed: 0,
  };
  state.seed = random;

  function resetPositions() {
    const [a, b] = state.fighters;
    Object.assign(a, makeFighter(FIGHTERS.ash, 420, 1), { wins: a.wins });
    Object.assign(b, makeFighter(FIGHTERS.breeze, 860, -1), { wins: b.wins });
    state.timer = ROUND_SECONDS;
    state.phase = 'fight'; state.phaseT = 0;
    state.winner = null; state.roundWinner = null; state.timeWinner = null;
    state.announcement = `ROUND ${state.round} — FIGHT!`;
    state.announceT = 2.5;
    state.sparks = [];
  }

  function resetMatch() {
    state.fighters[0].wins = 0; state.fighters[1].wins = 0;
    state.round = 1; state.winner = null;
    resetPositions();
    state.announcement = 'EMBER CLASH — ROUND 1';
  }

  function addSparks(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const ang = state.seed() * Math.PI * 2;
      const sp = 120 + state.seed() * 260;
      state.sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 80, life: 0.35 + state.seed() * 0.25, t: 0, color });
    }
  }

  function endRound(winnerIdx, byTimeout) {
    state.roundWinner = winnerIdx;
    state.timeWinner = byTimeout;
    if (winnerIdx !== null) state.fighters[winnerIdx].wins += 1;
    const loser = winnerIdx === null ? null : state.fighters[1 - winnerIdx];
    if (loser) { loser.state = 'ko'; loser.stateT = 0; }
    if (winnerIdx !== null && state.fighters[winnerIdx].wins >= ROUNDS_TO_WIN) {
      state.phase = 'matchEnd'; state.winner = winnerIdx;
      state.announcement = `${state.fighters[winnerIdx].def.name} WINS THE MATCH!`;
    } else {
      state.phase = 'roundEnd';
      state.announcement = winnerIdx === null ? 'DRAW!' : `${state.fighters[winnerIdx].def.name} TAKES ROUND ${state.round}!`;
    }
    state.phaseT = 0;
    state.announceT = 2.2;
    return EVENT_KO | EVENT_ROUND;
  }

  function tryHit(att, def, kind) {
    const m = MOVES[kind];
    const reach = m.range;
    const gap = Math.abs(def.x - att.x);
    const inFront = (def.x - att.x) * att.facing > 0;
    if (!inFront || gap > reach + 34) return 0;
    const blocked = def.blocking && def.onGround && (def.x - att.x) * def.facing < 0;
    const dmg = blocked ? Math.ceil(m.damage / 4) : m.damage;
    def.hp = Math.max(0, def.hp - dmg);
    def.flash = 0.18;
    def.vx = att.facing * (blocked ? m.knockback * 0.4 : m.knockback);
    if (!blocked) { def.state = 'hit'; def.stateT = 0; def.move = null; }
    att.meter = Math.min(100, att.meter + (blocked ? 4 : 10));
    const hx = att.x + att.facing * Math.min(gap, reach);
    addSparks(hx, def.y - 95, blocked ? '#9fb4c7' : att.def.accent, blocked ? 5 : 12);
    return blocked ? EVENT_BLOCK : EVENT_HIT;
  }

  function stepFighter(f, foe, input, dt) {
    f.flash = Math.max(0, f.flash - dt);
    f.cooldown = Math.max(0, f.cooldown - dt);
    if (f.state === 'ko') { f.stateT += dt; f.vx *= 0.9; f.x += f.vx * dt; return; }
    if (f.state === 'hit') {
      f.stateT += dt;
      f.x += f.vx * dt; f.vx *= 0.86;
      if (f.stateT > 0.28) { f.state = 'idle'; f.stateT = 0; }
      return;
    }
    const attacking = f.state === 'punch' || f.state === 'kick' || f.state === 'special';
    if (attacking) {
      f.stateT += dt;
      const m = MOVES[f.move];
      const total = m.startup + m.active + m.recover;
      if (!f.hitDone && f.stateT >= m.startup && f.stateT <= m.startup + m.active) {
        f.hitDone = true;
        const ev = tryHit(f, foe, f.move);
        if (ev) f.lastEvent = ev;
      }
      f.x += f.vx * dt; f.vx *= 0.8;
      if (f.stateT >= total) { f.state = 'idle'; f.stateT = 0; f.move = null; }
    } else {
      f.blocking = Boolean(input.block) && f.onGround;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (f.blocking) f.vx = 0;
      else if (dir !== 0) {
        f.vx = dir * f.def.walk; f.state = 'walk'; f.walkPhase += dt * 11;
      } else { f.vx = 0; f.state = 'idle'; }
      if (input.jump && f.onGround) { f.vy = JUMP_VELOCITY; f.onGround = false; f.state = 'jump'; }
      if (input.punch) startMove(f, 'punch');
      else if (input.kick) startMove(f, 'kick');
      else if (input.special && f.cooldown <= 0) { startMove(f, 'special'); f.cooldown = f.def.specialCooldown; }
      f.x += f.vx * dt;
    }
    // Gravity and ground.
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) { f.y = FIELD.groundY; f.vy = 0; f.onGround = true; if (f.state === 'jump') f.state = 'idle'; }
    else f.onGround = false;
    f.x = Math.max(70, Math.min(FIELD.width - 70, f.x));
    // Face the foe.
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  function step(dt, inputA, inputB) {
    let events = 0;
    for (const s of state.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; }
    state.sparks = state.sparks.filter((s) => s.t < s.life);
    if (state.phase !== 'fight') {
      state.phaseT += dt;
      if (state.phaseT > 2.2) {
        if (state.phase === 'matchEnd') { /* wait for restart */ }
        else { state.round += 1; resetPositions(); }
      }
      return 0;
    }
    state.timer -= dt;
    if (state.announceT > 0) {
      state.announceT -= dt;
      if (state.announceT <= 0) state.announcement = '';
    }
    const [a, b] = state.fighters;
    a.lastEvent = 0; b.lastEvent = 0;
    stepFighter(a, b, inputA, dt);
    stepFighter(b, a, inputB, dt);
    // Keep fighters from overlapping.
    const gap = b.x - a.x;
    if (Math.abs(gap) < 56) {
      const push = (56 - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1);
      a.x -= push; b.x += push;
    }
    events |= a.lastEvent | b.lastEvent;
    if (a.hp <= 0 || b.hp <= 0) return events | endRound(a.hp <= 0 && b.hp <= 0 ? null : (a.hp <= 0 ? 1 : 0), false);
    if (state.timer <= 0) {
      state.timer = 0;
      if (a.hp === b.hp) return events | endRound(null, true);
      return events | endRound(a.hp > b.hp ? 0 : 1, true);
    }
    return events;
  }

  resetMatch();
  return { state, step, resetMatch, resetPositions, STEP };
}

export { STEP };
