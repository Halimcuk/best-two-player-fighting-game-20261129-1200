// Ember Clash: canvas renderer. Draws the arena, both stickmen (procedural
// poses per state, so every frame is the game's own art), health and meter
// bars, timer, round pips, sparks and the title / pause / KO screens.
import { FIELD, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function bar(ctx, x, y, w, h, frac, fill, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a2b3f';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = fill;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

function limb(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/** Draw one stickman at fighter f. Poses differ by state: punch reaches, kick extends, special spins. */
function drawFighter(ctx, f) {
  const c = f.def.color;
  const flash = f.flash > 0;
  const col = flash ? '#ffffff' : c;
  const hipY = f.y - 78;
  const headY = f.y - 148;
  const dir = f.facing;
  const t = f.stateT;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  // Legs.
  const frontFootX = f.x + dir * (18 + walkSwing);
  const backFootX = f.x - dir * (14 - walkSwing * 0.7);
  limb(ctx, f.x, hipY, frontFootX, f.y, col, 6);
  limb(ctx, f.x, hipY, backFootX, f.y, col, 6);
  // Torso.
  limb(ctx, f.x, hipY, f.x, headY + 22, col, 7);
  // Head with a bandana tail in the fighter's accent colour.
  ctx.fillStyle = flash ? '#ffffff' : c;
  ctx.beginPath(); ctx.arc(f.x, headY, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = f.def.accent; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(f.x - dir * 10, headY - 4); ctx.lineTo(f.x - dir * 34, headY - 12 + Math.sin(t * 9) * 3); ctx.stroke();
  ctx.fillStyle = '#14101c';
  ctx.beginPath(); ctx.arc(f.x + dir * 7, headY - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  // Arms depend on the move.
  const shoulderY = headY + 34;
  if (f.state === 'punch') {
    const ext = t < 0.06 ? t / 0.06 : t > 0.14 ? Math.max(0.3, 1 - (t - 0.14) * 4) : 1;
    limb(ctx, f.x, shoulderY, f.x + dir * (20 + 52 * ext), shoulderY + 4, col, 6);
    limb(ctx, f.x, shoulderY, f.x - dir * 16, shoulderY + 18, col, 6);
  } else if (f.state === 'kick') {
    const ext = t < 0.12 ? t / 0.12 : t > 0.22 ? Math.max(0.3, 1 - (t - 0.22) * 3) : 1;
    limb(ctx, f.x, hipY, f.x + dir * (26 + 74 * ext), hipY + 26, col, 7);
    limb(ctx, f.x, shoulderY, f.x - dir * 18, shoulderY + 16, col, 6);
    limb(ctx, f.x, shoulderY, f.x + dir * 12, shoulderY + 20, col, 6);
  } else if (f.state === 'special') {
    // Whirlwind / dash spin: arms out, body leaning, motion arc.
    const spin = Math.sin(t * 22) * 14;
    limb(ctx, f.x, shoulderY, f.x + dir * 46, shoulderY - 10 + spin, col, 6);
    limb(ctx, f.x, shoulderY, f.x - dir * 46, shoulderY - 10 - spin, col, 6);
    ctx.strokeStyle = f.def.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, hipY - 20, 52, t * 8, t * 8 + Math.PI * 1.2); ctx.stroke();
  } else if (f.state === 'hit') {
    limb(ctx, f.x, shoulderY, f.x - dir * 26, shoulderY - 14, col, 6);
    limb(ctx, f.x, shoulderY, f.x + dir * 10, shoulderY - 22, col, 6);
  } else if (f.state === 'ko') {
    // Lying flat: draw rotated by translating the whole figure down.
    limb(ctx, f.x - 34, f.y - 8, f.x + 34, f.y - 8, col, 7);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(f.x - 44, f.y - 14, 15, 0, Math.PI * 2); ctx.fill();
    return;
  } else if (f.blocking) {
    limb(ctx, f.x, shoulderY, f.x + dir * 30, shoulderY - 6, col, 6);
    limb(ctx, f.x, shoulderY, f.x + dir * 30, shoulderY + 16, col, 6);
    ctx.strokeStyle = '#9fb4c7'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x + dir * 34, shoulderY + 4, 26, -1.2, 1.2); ctx.stroke();
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : Math.sin(t * 2.4) * 3;
    limb(ctx, f.x, shoulderY, f.x + dir * (20 + swing), shoulderY + 14, col, 6);
    limb(ctx, f.x, shoulderY, f.x - dir * (14 - swing * 0.5), shoulderY + 16, col, 6);
  }
  // Special-ready glow ring.
  if (f.cooldown <= 0 && f.state !== 'ko') {
    ctx.strokeStyle = f.def.accent; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, 44, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen) {
    const W = FIELD.width, H = FIELD.height;
    canvas.width = W; canvas.height = H;
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop); sky.addColorStop(0.55, PALETTE.skyMid); sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, FIELD.groundY);
    // Sun and mountains.
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(640, 470, 74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.pillar;
    ctx.beginPath(); ctx.moveTo(0, 620); ctx.lineTo(220, 380); ctx.lineTo(430, 620); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(760, 620); ctx.lineTo(1010, 340); ctx.lineTo(1280, 620); ctx.closePath(); ctx.fill();
    // Ground.
    ctx.fillStyle = PALETTE.groundTop; ctx.fillRect(0, FIELD.groundY, W, 10);
    ctx.fillStyle = PALETTE.ground; ctx.fillRect(0, FIELD.groundY + 10, W, H - FIELD.groundY - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 12; i += 1) ctx.fillRect(60 + i * 108, FIELD.groundY + 34, 52, 4);
    // Torches at the edges.
    for (const tx of [90, 1190]) {
      ctx.fillStyle = '#241a2e'; ctx.fillRect(tx - 4, 520, 8, 100);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(tx, 512, 12, 0, Math.PI * 2); ctx.fill();
    }

    const [a, b] = state.fighters;
    // Health bars.
    ctx.font = `700 26px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${a.def.name} · ${a.def.style}`, 40, 44);
    ctx.textAlign = 'right';
    ctx.fillText(`${b.def.name} · ${b.def.style}`, 1240, 44);
    bar(ctx, 40, 56, 480, 22, a.hp / 100, a.def.color, false);
    bar(ctx, 760, 56, 480, 22, b.hp / 100, b.def.color, true);
    // Meter bars (special charge) + cooldown label.
    bar(ctx, 40, 84, 480, 8, a.meter / 100, a.def.accent, false);
    bar(ctx, 760, 84, 480, 8, b.meter / 100, b.def.accent, true);
    ctx.font = `600 15px ${FONT}`; ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'left';
    ctx.fillText(a.cooldown <= 0 ? `${a.def.specialName} READY` : `${a.def.specialName} ${a.cooldown.toFixed(1)}s`, 40, 116);
    ctx.textAlign = 'right';
    ctx.fillText(b.cooldown <= 0 ? `${b.def.specialName} READY` : `${b.def.specialName} ${b.cooldown.toFixed(1)}s`, 1240, 116);
    // Timer and round pips.
    ctx.fillStyle = PALETTE.timerBg;
    ctx.beginPath(); ctx.arc(640, 66, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(state.timer)), 640, 78);
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.wins ? a.def.color : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(560 - i * 26, 66, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.wins ? b.def.color : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(720 + i * 26, 66, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = `600 16px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`ROUND ${state.round}`, 640, 128);

    // Fighters and sparks.
    drawFighter(ctx, a);
    drawFighter(ctx, b);
    for (const s of state.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - s.t / s.life);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // Move-range hint: faint reach arcs under each fighter during play.
    if (screen === SCREEN_PLAY) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y + 6); ctx.lineTo(a.x + a.facing * 195, a.y + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.x, b.y + 6); ctx.lineTo(b.x + b.facing * 195, b.y + 6); ctx.stroke();
    }

    // Announcement banner (play screen only; the over screen has its own KO text).
    if (state.announcement && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.panel;
      const w = Math.min(900, ctx.measureText(state.announcement).width + 80);
      ctx.fillRect(640 - w / 2, 170, w, 64);
      ctx.fillStyle = PALETTE.text; ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(state.announcement, 640, 214);
    }

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(16, 8, 24, 0.62)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PALETTE.text; ctx.textAlign = 'center';
      ctx.font = `800 84px ${FONT}`;
      ctx.fillText('EMBER CLASH', 640, 210);
      ctx.font = `600 26px ${FONT}`; ctx.fillStyle = PALETTE.accent || '#ffb347';
      ctx.fillText('Two stickmen. One arena. No mercy, just range.', 640, 258);
      ctx.fillStyle = a.def.color; ctx.font = `700 30px ${FONT}`; ctx.textAlign = 'left';
      ctx.fillText('ASH — Ember Brawler', 300, 340);
      ctx.fillStyle = b.def.color; ctx.textAlign = 'right';
      ctx.fillText('BREEZE — Gale Dancer', 980, 340);
      ctx.fillStyle = PALETTE.text; ctx.font = `400 21px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('Player 1 (left): A / D move · W jump · S block · F punch · G kick · H Ember Dash', 640, 410);
      ctx.fillText('Player 2 (right): ← / → move · ↑ jump · ↓ block · , punch · . kick · / Whirlwind Spin', 640, 444);
      ctx.fillText('First to 2 rounds wins. R restarts the round. Click START or press Enter.', 640, 478);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(540, 510, 200, 56);
      ctx.fillStyle = '#241a2e'; ctx.font = `800 26px ${FONT}`;
      ctx.fillText('START', 640, 547);
    }

    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(16, 8, 24, 0.66)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PALETTE.text; ctx.font = `800 64px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 340);
      ctx.font = `400 22px ${FONT}`;
      ctx.fillText('Press P to resume · R restarts the round', 640, 390);
    }

    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(16, 8, 24, 0.55)'; ctx.fillRect(0, 0, W, H);
      const w = state.winner;
      ctx.fillStyle = '#ffb347'; ctx.font = `800 92px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('K.O.!', 640, 300);
      if (w !== null) {
        ctx.fillStyle = state.fighters[w].def.color; ctx.font = `800 48px ${FONT}`;
        ctx.fillText(`${state.fighters[w].def.name} WINS THE MATCH`, 640, 372);
        ctx.fillStyle = PALETTE.text; ctx.font = `400 24px ${FONT}`;
        ctx.fillText(`${state.fighters[w].wins} rounds to ${state.fighters[1 - w].wins} — press R or click RESTART for a rematch`, 640, 420);
      }
      ctx.fillStyle = '#ffb347'; ctx.fillRect(520, 460, 240, 56);
      ctx.fillStyle = '#241a2e'; ctx.font = `800 26px ${FONT}`;
      ctx.fillText('RESTART', 640, 497);
    }
  }

  return { draw };
}
