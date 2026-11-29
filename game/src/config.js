// Ember Clash: tuning numbers and colours in one place.
// The arena is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; the higher health wins when time runs out. */
export const ROUND_SECONDS = 60;
/** Rounds to win the match. */
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2200;
export const WALK = { ash: 300, breeze: 340 };
export const JUMP_VELOCITY = -820;
export const FIGHTER_RADIUS = 34;

/**
 * Each fighter's moves. Punch is close and fast, kick is longer and heavier,
 * and the special is the longest reach of all but leaves the fighter open and
 * needs its cooldown to finish before it can be used again.
 */
export const MOVES = {
  punch: { range: 82, damage: 6, startup: 0.06, active: 0.08, recover: 0.14, knockback: 120, lunge: 30 },
  kick: { range: 122, damage: 10, startup: 0.12, active: 0.10, recover: 0.24, knockback: 240, lunge: 50 },
  special: { range: 195, damage: 15, startup: 0.18, active: 0.14, recover: 0.42, knockback: 420, lunge: 260 },
};

export const FIGHTERS = {
  ash: {
    id: 'ash',
    name: 'ASH',
    style: 'Ember Brawler',
    color: '#e5484d',
    dark: '#8f1d22',
    accent: '#ffb347',
    specialName: 'Ember Dash',
    specialCooldown: 5,
    walk: WALK.ash,
    blurb: 'Slow, heavy hits. His Ember Dash lunges across the arena.',
  },
  breeze: {
    id: 'breeze',
    name: 'BREEZE',
    style: 'Gale Dancer',
    color: '#2dd4bf',
    dark: '#0f766e',
    accent: '#a5f3fc',
    specialName: 'Whirlwind Spin',
    specialCooldown: 4,
    walk: WALK.breeze,
    blurb: 'Fast feet and a spinning special that sweeps a wide arc.',
  },
};

export const PALETTE = {
  skyTop: '#2b1a4d',
  skyMid: '#7c2d4e',
  skyLow: '#e07840',
  ground: '#3a2b3f',
  groundTop: '#5b4356',
  pillar: '#241a2e',
  text: '#fff7e8',
  muted: '#d8c9b8',
  panel: 'rgba(20, 12, 28, 0.72)',
  timerBg: '#241a2e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
