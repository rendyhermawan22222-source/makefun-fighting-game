// Drawing only: the fight's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Fighters are drawn in code — posed
// limbs, headbands and sashes, no borrowed art — and every stage paints its own skyline.

import { FIELD, FONT, PALETTE, STAGES } from './config.js';
import { moveList, ROSTER } from './fighters.js';
import { DIFFICULTY_ORDER, DIFFICULTIES } from './ai.js';
import { CONTROLS_TEXT } from './input.js';
import { F_ATTACK, F_BLOCK, F_BLOCKSTUN, F_CROUCH, F_DOWN, F_HITSTUN, F_JUMP, F_KO, F_WALK, F_WIN, phaseBanner } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MODE = 'mode';
export const SCREEN_STAGE = 'stage';
export const SCREEN_FIGHTER = 'fighter';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH = 'match';

const MODES = [
  { id: 'versus', name: 'VERSUS — 2 PLAYERS', desc: 'Two pendekar, one keyboard. Best of 3 rounds.' },
  { id: 'cpu', name: 'VS CPU — ARCADE LADDER', desc: 'Fight Sari (or Raka) driven by the AI. Pick a difficulty.' },
  { id: 'training', name: 'TRAINING — LATIHAN', desc: 'A patient dummy, frame data on screen, reset any time.' },
];

function hpColor(hp) {
  if (hp > 50) return PALETTE.hpHigh;
  if (hp > 25) return PALETTE.hpMid;
  return PALETTE.hpLow;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function limb(x1, y1, x2, y2, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  // ---- stages ----

  function drawSkyline(stage, time) {
    const sky = stage.sky;
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, sky[0]);
    grad.addColorStop(0.45, sky[1]);
    grad.addColorStop(0.8, sky[2]);
    grad.addColorStop(1, sky[3]);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun or moon.
    context.fillStyle = stage.sun.color;
    context.globalAlpha = 0.9;
    context.beginPath();
    context.arc(stage.sun.x, stage.sun.y, stage.sun.r, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.25;
    context.beginPath();
    context.arc(stage.sun.x, stage.sun.y, stage.sun.r * 1.7, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    // Far silhouette layer.
    context.fillStyle = stage.haze;
    context.globalAlpha = 0.55;
    if (stage.silhouette === 'stupas') {
      for (let i = 0; i < 7; i += 1) {
        const x = 60 + i * 185;
        const w = 90 + (i % 3) * 22;
        const h = 120 + (i % 2) * 40;
        context.beginPath();
        context.moveTo(x, FIELD.groundY);
        context.lineTo(x, FIELD.groundY - h + 30);
        context.arc(x + w / 2, FIELD.groundY - h + 30, w / 2, Math.PI, 0);
        context.lineTo(x + w, FIELD.groundY);
        context.closePath();
        context.fill();
        rect(x + w / 2 - 4, FIELD.groundY - h - 26, 8, 26, stage.haze);
      }
    } else if (stage.silhouette === 'skyline') {
      for (let i = 0; i < 12; i += 1) {
        const w = 62 + ((i * 37) % 50);
        const h = 140 + ((i * 53) % 190);
        const x = i * 108;
        rect(x, FIELD.groundY - h, w, h, stage.haze);
        if (i % 3 === 0) rect(x + w / 2 - 3, FIELD.groundY - h - 26, 6, 26, stage.haze);
      }
    } else {
      // Bali split gates: two tall pillars with tiered roofs.
      for (const gx of [150, 1020]) {
        rect(gx, FIELD.groundY - 260, 44, 260, stage.haze);
        rect(gx - 14, FIELD.groundY - 260, 72, 18, stage.haze);
        rect(gx - 8, FIELD.groundY - 300, 60, 16, stage.haze);
        rect(gx, FIELD.groundY - 332, 44, 16, stage.haze);
      }
      context.beginPath();
      context.moveTo(560, FIELD.groundY);
      context.lineTo(640, FIELD.groundY - 180);
      context.lineTo(720, FIELD.groundY);
      context.closePath();
      context.fill();
    }
    context.globalAlpha = 1;
    // Floor.
    context.fillStyle = stage.floor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.floorLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    context.fillStyle = stage.accent;
    context.globalAlpha = 0.35;
    context.fillRect(0, FIELD.groundY + 46, FIELD.width, 2);
    context.globalAlpha = 1;
    // Crowd silhouettes along the floor.
    if (stage.crowd) {
      context.fillStyle = 'rgba(8, 8, 14, 0.8)';
      for (let i = 0; i < 46; i += 1) {
        const x = 20 + i * 28;
        const bob = Math.sin(time * 2.4 + i * 1.7) * 3;
        context.beginPath();
        context.arc(x, FIELD.groundY + 84 + bob, 9, 0, Math.PI * 2);
        context.fill();
        context.fillRect(x - 12, FIELD.groundY + 92 + bob, 24, 22);
      }
    }
    // Torches.
    if (stage.torches) {
      for (const tx of [120, 1160]) {
        rect(tx - 3, FIELD.groundY - 78, 6, 78, '#3a2a1a');
        const flick = Math.sin(time * 11 + tx) * 4 + Math.sin(time * 23) * 2;
        context.fillStyle = '#ff9e57';
        context.beginPath();
        context.ellipse(tx, FIELD.groundY - 92 + flick * 0.4, 10, 18 + flick, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#ffd94c';
        context.beginPath();
        context.ellipse(tx, FIELD.groundY - 88, 5, 10 + flick * 0.5, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Rain.
    if (stage.rain) {
      context.strokeStyle = 'rgba(160, 200, 235, 0.4)';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let i = 0; i < 90; i += 1) {
        const rx = (i * 137 + time * 60) % 1320 - 20;
        const ry = (i * 89 + time * 820) % 720;
        context.moveTo(rx, ry);
        context.lineTo(rx - 7, ry + 16);
      }
      context.stroke();
    }
  }

  // ---- fighters ----

  /**
   * Draw one fighter, posed by state. The body is drawn facing right in local space, then
   * flipped by `facing`. `time` drives the idle bob and the crowd.
   */
  function drawFighter(fighter, time) {
    const def = fighter.def;
    const h = def.height;
    const w = def.width;
    const f = fighter.facing;
    const cx = fighter.x;
    const feet = fighter.y;
    context.save();
    context.translate(cx, feet);
    // Ground shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(0, 4, w * 0.72, 8, 0, 0, Math.PI * 2);
    context.fill();
    if (fighter.state === F_DOWN || fighter.state === F_KO) {
      // Lying flat: body along the ground, head toward the side it fell from.
      context.rotate(f < 0 ? 0 : 0);
      context.scale(f, 1);
      rect(-h * 0.52, -26, h * 0.95, 26, def.color);
      rect(-h * 0.52, -26, h * 0.95, 9, def.dark);
      context.beginPath();
      context.arc(h * 0.48, -14, 15, 0, Math.PI * 2);
      context.fillStyle = def.skin;
      context.fill();
      rect(h * 0.48 - 15, -26, 30, 6, def.headband);
      limb(-h * 0.5, -6, -h * 0.5 + 34, 2, 9, def.pants);
      limb(-h * 0.5, -6, -h * 0.5 + 30, 8, 9, def.pants);
      context.restore();
      return;
    }
    context.scale(f, 1);
    const bob = fighter.state === F_WALK ? Math.abs(Math.sin(time * 9)) * 3 : Math.sin(time * 3.2 + cx) * 2;
    const hipY = -h * 0.52 + bob * 0.3;
    const shoulderY = -h * 0.92 + bob * 0.3;
    const headY = -h * 1.02 + bob * 0.3;
    const crouch = fighter.state === F_CROUCH || (fighter.state === F_ATTACK && fighter.move && fighter.move.kind === 'low' && fighter.stateTime < fighter.move.startup) ? 1 : 0;
    const hipDrop = crouch * h * 0.14;
    const lean = fighter.state === F_HITSTUN || fighter.state === F_BLOCKSTUN ? -0.22 : fighter.state === F_WALK ? 0.06 : 0;
    const jumpLift = fighter.state === F_JUMP ? (feet - FIELD.groundY) : 0;
    context.translate(0, jumpLift);
    context.rotate(lean);
    // Legs.
    const legSpread = fighter.state === F_WALK ? 16 : 10;
    if (fighter.state === F_ATTACK && fighter.move) {
      const move = fighter.move;
      const striking = fighter.stateTime >= move.startup && fighter.stateTime < move.startup + move.active;
      const windup = fighter.stateTime < move.startup;
      if (move.id === 'special' && fighter.def.id === 'raka') {
        // Leaping tiger kick: both legs out, body horizontal-ish.
        limb(0, hipY, 52, hipY - 26, 13, def.pants);
        limb(0, hipY, -30, hipY + 8, 13, def.pants);
      } else if (move.kind === 'low') {
        // Low kick / sweep: front leg extended low, body dropped.
        limb(0, hipY + hipDrop, 8, -6, 13, def.pants);
        limb(0, hipY + hipDrop, striking ? 78 : 46, -10, 13, def.pants);
      } else if (move.id === 'spinKick' || move.key === 'spinKick' || move.name.includes('Putar') || move.name.includes('Putaran')) {
        limb(0, hipY, -14, -6, 13, def.pants);
        limb(0, hipY, striking ? 84 : 40, -h * 0.42, 13, def.pants);
      } else {
        limb(0, hipY, -legSpread, -4, 13, def.pants);
        limb(0, hipY, legSpread, -4, 13, def.pants);
      }
    } else if (fighter.state === F_JUMP) {
      limb(0, hipY, -16, -14, 13, def.pants);
      limb(0, hipY, 20, -20, 13, def.pants);
    } else {
      limb(0, hipY + hipDrop, -legSpread, -4, 13, def.pants);
      limb(0, hipY + hipDrop, legSpread, -4, 13, def.pants);
    }
    // Torso.
    const torsoTop = shoulderY + hipDrop * 0.7;
    const torsoBot = hipY + hipDrop;
    context.fillStyle = def.color;
    context.beginPath();
    context.roundRect(-w * 0.32, torsoTop, w * 0.64, torsoBot - torsoTop + 8, 8);
    context.fill();
    // Sash.
    context.fillStyle = def.sash;
    context.fillRect(-w * 0.32, torsoBot - 4, w * 0.64, 9);
    // Arms by pose.
    const guardX = 22;
    const guardY = torsoTop + 16;
    const skin = def.skin;
    if (fighter.state === F_ATTACK && fighter.move) {
      const move = fighter.move;
      const striking = fighter.stateTime >= move.startup && fighter.stateTime < move.startup + move.active;
      const ext = striking ? 1 : fighter.stateTime < move.startup ? 0.35 : 0.5;
      if (move.kind === 'low') {
        limb(6, torsoTop + 10, 26, torsoTop + 34, 11, skin);
        limb(-4, torsoTop + 12, 18, torsoTop + 40, 11, skin);
      } else if (move.id === 'special') {
        // Both arms swept back for the special.
        limb(6, torsoTop + 8, -22, torsoTop + 30, 11, skin);
        limb(-4, torsoTop + 12, -30, torsoTop + 44, 11, skin);
      } else {
        // Punch: front arm extends toward the opponent.
        limb(6, torsoTop + 10, 6 + 62 * ext, torsoTop + 8, 12, skin);
        limb(-4, torsoTop + 14, 14, torsoTop + 38, 11, skin);
      }
    } else if (fighter.state === F_BLOCK || fighter.state === F_BLOCKSTUN) {
      limb(6, torsoTop + 8, 30, torsoTop + 26, 12, skin);
      limb(-4, torsoTop + 12, 26, torsoTop + 40, 12, skin);
    } else if (fighter.state === F_HITSTUN) {
      limb(6, torsoTop + 8, -18, torsoTop - 6, 11, skin);
      limb(-4, torsoTop + 12, 26, torsoTop - 2, 11, skin);
    } else if (fighter.state === F_WIN) {
      limb(6, torsoTop + 8, 26, torsoTop - 44, 12, skin);
      limb(-4, torsoTop + 12, 18, torsoTop + 38, 11, skin);
    } else {
      // Guard: fists up near the chin.
      limb(6, torsoTop + 10, guardX, guardY - 6, 11, skin);
      limb(-4, torsoTop + 14, guardX - 12, guardY + 8, 11, skin);
    }
    // Head + headband.
    context.fillStyle = skin;
    context.beginPath();
    context.arc(4, headY, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = def.headband;
    context.fillRect(-11, headY - 12, 30, 7);
    context.fillRect(-16, headY - 10, 6, 16);
    // Special aura when the meter is full.
    if (fighter.meter >= 100 && fighter.state !== F_KO) {
      context.globalAlpha = 0.25 + Math.sin(time * 6) * 0.1;
      context.strokeStyle = '#ffd94c';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, -h * 0.55, h * 0.72, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    context.restore();
  }

  // ---- HUD ----

  function drawHealthBar(x, y, w, hp, name, roundsWon, alignRight, color) {
    context.textBaseline = 'alphabetic';
    text(name, alignRight ? x + w : x, y - 8, 22, PALETTE.text, alignRight ? 'right' : 'left', '700');
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      const px = alignRight ? x + w - 18 - i * 24 : x + i * 24;
      context.fillStyle = i < roundsWon ? PALETTE.gold : 'rgba(244, 239, 228, 0.25)';
      context.beginPath();
      context.arc(px + 9, y - 26, 8, 0, Math.PI * 2);
      context.fill();
    }
    rect(x - 3, y - 3, w + 6, 26, 'rgba(0, 0, 0, 0.55)');
    rect(x, y, w, 20, '#20242e');
    const fillW = Math.max(0, (w * hp) / 100);
    const fillX = alignRight ? x + w - fillW : x;
    context.fillStyle = hpColor(hp);
    context.fillRect(fillX, y, fillW, 20);
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.fillRect(x, y, w, 5);
  }

  function drawMeter(x, y, w, meter, alignRight, label) {
    text(label, alignRight ? x + w : x, y - 6, 15, meter >= 100 ? PALETTE.meterFull : PALETTE.muted, alignRight ? 'right' : 'left', '700');
    rect(x - 2, y - 2, w + 4, 14, 'rgba(0, 0, 0, 0.55)');
    rect(x, y, w, 10, '#20242e');
    const fillW = (w * meter) / 100;
    const fillX = alignRight ? x + w - fillW : x;
    context.fillStyle = meter >= 100 ? PALETTE.meterFull : PALETTE.meter;
    context.fillRect(fillX, y, fillW, 10);
    if (meter >= 100) {
      text('SPECIAL READY — press L / NumEnter', alignRight ? x + w : x, y + 30, 14, PALETTE.meterFull, alignRight ? 'right' : 'left', '700');
    }
  }

  function drawHud(fight, time, stage) {
    const [a, b] = fight.fighters;
    drawHealthBar(36, 44, 470, a.hp, `${a.def.name} — ${a.def.title}`, a.roundsWon, false, a.def.color);
    drawHealthBar(774, 44, 470, b.hp, `${b.def.name} — ${b.def.title}`, b.roundsWon, true, b.def.color);
    // Timer.
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.beginPath();
    context.arc(640, 56, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(640, 56, 34, 0, Math.PI * 2);
    context.stroke();
    text(String(Math.ceil(fight.timer)), 640, 66, 30, PALETTE.text, 'center', '800');
    text(`ROUND ${fight.round}`, 640, 106, 15, PALETTE.muted, 'center', '700');
    // Meters.
    drawMeter(36, 668, 300, a.meter, false, 'SPECIAL');
    drawMeter(944, 668, 300, b.meter, true, 'SPECIAL');
    // Combo counters.
    if (a.combo >= 2) {
      text(`${a.combo} HITS`, 200, 150, 34, PALETTE.gold, 'center', '800');
      text(`${a.def.name} COMBO`, 200, 178, 15, PALETTE.muted, 'center', '700');
    }
    if (b.combo >= 2) {
      text(`${b.combo} HITS`, 1080, 150, 34, PALETTE.gold, 'center', '800');
      text(`${b.def.name} COMBO`, 1080, 178, 15, PALETTE.muted, 'center', '700');
    }
    text(stage.name, 640, 700, 13, 'rgba(244, 239, 228, 0.5)', 'center');
  }

  function drawSparks(fight) {
    for (const s of fight.sparks) {
      context.globalAlpha = Math.max(0, s.life / s.max);
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (const f of fight.floats) {
      context.globalAlpha = Math.max(0, f.life / f.max);
      text(f.text, f.x, f.y, f.size, f.color, 'center', '800');
    }
    context.globalAlpha = 1;
  }

  function drawBanner(fight) {
    const label = phaseBanner(fight);
    if (!label) return;
    const big = fight.phase === 'matchEnd';
    context.textBaseline = 'alphabetic';
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(0, 250, FIELD.width, big ? 150 : 110);
    text(label, FIELD.width / 2, big ? 330 : 318, big ? 64 : 72, fight.phase === 'roundEnd' && !fight.draw ? PALETTE.red : PALETTE.gold, 'center', '900');
    if (fight.phase === 'roundEnd' && fight.roundWinner >= 0) {
      const winner = fight.fighters[fight.roundWinner];
      text(`${winner.def.name} takes the round — ${winner.roundsWon} : ${fight.fighters[1 - fight.roundWinner].roundsWon}`, FIELD.width / 2, 356, 20, PALETTE.text, 'center');
    }
    if (fight.phase === 'matchEnd') {
      const winner = fight.fighters[fight.matchWinner];
      if (winner) text(`${winner.def.name} — ${winner.def.title} — wins the match ${winner.roundsWon} : ${fight.fighters[1 - fight.matchWinner].roundsWon}`, FIELD.width / 2, 372, 20, PALETTE.text, 'center');
      text('Press Enter for a rematch · Esc for the title screen', FIELD.width / 2, 470, 18, PALETTE.muted, 'center');
    }
  }

  // ---- panels ----

  function drawPanel(title, lines, prompt, accent) {
    const width = 860;
    const lineH = 30;
    const height = 150 + lines.length * lineH + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', '900');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * lineH, 20, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center', '700');
  }

  function drawList(items, selected, y0, lineH) {
    context.textBaseline = 'alphabetic';
    for (let i = 0; i < items.length; i += 1) {
      const y = y0 + i * lineH;
      if (i === selected) {
        context.fillStyle = 'rgba(247, 200, 115, 0.16)';
        context.fillRect(180, y - 26, FIELD.width - 360, 40);
        context.fillStyle = PALETTE.gold;
        context.fillRect(180, y - 26, 5, 40);
      }
      text(items[i].name, FIELD.width / 2, y, 24, i === selected ? PALETTE.text : PALETTE.muted, 'center', i === selected ? '800' : '400');
      if (items[i].desc) text(items[i].desc, FIELD.width / 2, y + 22, 15, PALETTE.muted, 'center');
    }
  }

  function drawFighterCard(def, x, y, selected, label) {
    context.fillStyle = selected ? 'rgba(247, 200, 115, 0.14)' : 'rgba(0, 0, 0, 0.35)';
    context.fillRect(x, y, 300, 300);
    context.strokeStyle = selected ? PALETTE.gold : 'rgba(244, 239, 228, 0.25)';
    context.lineWidth = selected ? 3 : 1;
    context.strokeRect(x, y, 300, 300);
    text(label, x + 150, y + 34, 15, PALETTE.muted, 'center', '700');
    // A still of the fighter, drawn by the same code as the fight.
    const fake = { def, x: x + 150, y: y + 250, facing: 1, state: 'idle', stateTime: 0, move: null, meter: 100, hp: 100 };
    drawFighter(fake, 1.2);
    text(def.name, x + 150, y + 210, 30, PALETTE.text, 'center', '900');
    text(def.title, x + 150, y + 238, 17, def.color, 'center', '700');
    text(def.style, x + 150, y + 268, 13, PALETTE.muted, 'center');
  }

  // ---- main draw ----

  /**
   * Paint one frame. `ui` carries the screen and whatever that screen needs: the fight, the
   * menu selections, and the training readout.
   */
  function draw(ui, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = ui.fight && ui.fight.shake > 0 ? (Math.random() - 0.5) * ui.fight.shake : 0;
    const shakeY = ui.fight && ui.fight.shake > 0 ? (Math.random() - 0.5) * ui.fight.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    const fight = ui.fight;
    if (ui.screen === SCREEN_TITLE) {
      const stage = STAGES[0];
      drawSkyline(stage, time);
      // Two fighters posed on the title screen.
      const a = { def: ROSTER[0], x: 420, y: FIELD.groundY, facing: 1, state: 'idle', stateTime: 0, move: null, meter: 0, hp: 100 };
      const b = { def: ROSTER[1], x: 860, y: FIELD.groundY, facing: -1, state: 'idle', stateTime: 0, move: null, meter: 0, hp: 100 };
      drawFighter(a, time);
      drawFighter(b, time);
      context.textBaseline = 'alphabetic';
      text('SILAT ARENA', FIELD.width / 2, 150, 84, PALETTE.text, 'center', '900');
      text('DUEL NUSANTARA', FIELD.width / 2, 205, 30, PALETTE.gold, 'center', '800');
      text('A two-player pencak-silat duel — 2 fighters · 6 moves each · 3 stages · best of 3 rounds', FIELD.width / 2, 250, 19, PALETTE.muted, 'center');
      text('Press Enter or click to begin', FIELD.width / 2, 420, 22, PALETTE.gold, 'center', '700');
      text('P1 WASD + F G H J K L · P2 Arrows + Numpad · Hold away to block', FIELD.width / 2, 470, 16, PALETTE.muted, 'center');
      text('Original art, fighters and sounds — drawn and synthesized in code', FIELD.width / 2, 700, 13, 'rgba(244, 239, 228, 0.45)', 'center');
      return;
    }

    if (ui.screen === SCREEN_MODE) {
      drawSkyline(STAGES[0], time);
      drawPanel('CHOOSE YOUR DUEL', [], '↑ ↓ to choose · Enter to confirm · Esc back', PALETTE.gold);
      drawList(MODES, ui.menuIndex, 300, 62);
      return;
    }

    if (ui.screen === SCREEN_STAGE) {
      const stage = STAGES[ui.stageIndex];
      drawSkyline(stage, time);
      drawPanel('CHOOSE THE ARENA', [
        `${stage.name} — ${stage.place}`,
        '← → to choose · Enter to confirm · Esc back',
      ], '', PALETTE.gold);
      text(`◀  ${stage.name}  ▶`, FIELD.width / 2, 520, 26, PALETTE.text, 'center', '800');
      return;
    }

    if (ui.screen === SCREEN_FIGHTER) {
      drawSkyline(STAGES[ui.stageIndex], time);
      const p1Label = ui.mode === 'cpu' ? 'YOU — PLAYER 1' : 'PLAYER 1';
      const p2Label = ui.mode === 'cpu' ? `CPU — ${DIFFICULTIES[ui.difficulty].label}` : 'PLAYER 2';
      drawFighterCard(ROSTER[ui.p1Index], 300, 150, true, p1Label);
      drawFighterCard(ROSTER[ui.p2Index], 680, 150, true, p2Label);
      text('CHOOSE YOUR PENDEKAR', FIELD.width / 2, 110, 36, PALETTE.text, 'center', '900');
      text(ui.mode === 'cpu'
        ? 'P1: ← → to choose, Enter to confirm · the CPU takes the other fighter'
        : 'P1: ← → to choose, Enter to confirm · then P2 chooses',
      FIELD.width / 2, 500, 17, PALETTE.muted, 'center');
      if (ui.mode === 'cpu') {
        text(`CPU difficulty: ${DIFFICULTIES[ui.difficulty].label}  (↑ ↓ to change)`, FIELD.width / 2, 536, 17, PALETTE.gold, 'center', '700');
      }
      return;
    }

    if (!fight) return;
    const stage = STAGES.find((s) => s.id === fight.stage) || STAGES[0];
    drawSkyline(stage, time);
    for (const fighter of fight.fighters) drawFighter(fighter, time);
    drawSparks(fight);
    drawHud(fight, time, stage);
    drawBanner(fight);

    if (ui.screen === SCREEN_PAUSED) {
      const [a, b] = fight.fighters;
      const lines = [
        `${a.def.name} vs ${b.def.name} — ${stage.name}`,
        '',
        ...CONTROLS_TEXT,
        '',
        'Move list — P1 / P2:',
        ...moveList(a.def).map((m) => `  ${m.name} — ${m.startup.toFixed(2)}s startup · ${m.range}px reach · ${m.damage} dmg`),
      ];
      drawPanel('PAUSED', lines, 'P / Esc to resume · Enter to quit to title', PALETTE.gold);
    }

    if (ui.screen === SCREEN_PLAY && fight.mode === 'training') {
      const [a, b] = fight.fighters;
      context.textBaseline = 'alphabetic';
      text('TRAINING — LATIHAN', FIELD.width / 2, 130, 18, PALETTE.gold, 'center', '800');
      text('Dummy stands still (hold ↓+← to make it crouch-block) · R resets the round', FIELD.width / 2, 152, 14, PALETTE.muted, 'center');
      if (a.lastMoveData) {
        const m = a.lastMoveData;
        text(`Last move: ${m.name} — startup ${m.startup.toFixed(2)}s · active ${m.active.toFixed(2)}s · recovery ${m.recovery.toFixed(2)}s · ${m.range}px · ${m.damage} dmg · ${m.kind}`,
          FIELD.width / 2, 640, 14, PALETTE.text, 'center');
      }
    }

    // Special flash over everything.
    if (fight.flash > 0) {
      context.globalAlpha = Math.min(0.5, fight.flash * 2);
      context.fillStyle = fight.flashColor || '#ffffff';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalAlpha = 1;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, MODES };
}
