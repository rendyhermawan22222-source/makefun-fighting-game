// The fight simulation: two fighters, fixed 1/60 s steps, no rendering here. A fight moves
// through intro -> fight -> roundEnd -> (next round) -> matchEnd. Every hit is resolved from
// the move tables in fighters.js: range, frame data, block rules, knockdown, meter and combos.

import {
  ARENA, COMBO_WINDOW, FIELD, HITSTOP, KNOCKDOWN_SECONDS, METER, MIN_GAP,
  ROUNDS_TO_WIN, ROUND_SECONDS, SPAWN_GAP, SPECIAL_COST, STEP,
} from './config.js';
import { fighterById } from './fighters.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SPECIAL = 16;
export const EVENT_MATCH = 32;
export const EVENT_SWEEP = 64;

/** Fighter states. `block` is held; `hitstun`/`blockstun`/`down` are forced. */
export const F_IDLE = 'idle';
export const F_WALK = 'walk';
export const F_JUMP = 'jump';
export const F_CROUCH = 'crouch';
export const F_ATTACK = 'attack';
export const F_BLOCK = 'block';
export const F_HITSTUN = 'hitstun';
export const F_BLOCKSTUN = 'blockstun';
export const F_DOWN = 'down';
export const F_DASH = 'dash';
export const F_KO = 'ko';
export const F_WIN = 'win';

const GRAVITY = 2400;
const DASH_TIME = 0.18;
const DASH_SPEED = 760;
const DASH_COOLDOWN = 0.55;

/** A blank per-step input: held directions plus edge-triggered attack presses. */
export function blankInput() {
  return {
    left: false, right: false, up: false, down: false,
    jab: false, cross: false, lowKick: false, spinKick: false, sweep: false,
    special: false, dash: false,
  };
}

function makeFighter(def, x, facing) {
  return {
    def, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: 100, meter: 0, roundsWon: 0,
    state: F_IDLE, stateTime: 0, move: null, moveHit: false, moveHits: 0, hitTimer: 0,
    blocking: false, crouching: false, airborne: false,
    dashCooldown: 0, combo: 0, comboTimer: 0, lastMoveName: '', lastMoveData: null,
    wins: 0,
  };
}

/**
 * Create a fresh fight. `mode` is 'versus' | 'cpu' | 'training'; `difficulty` is
 * 'easy' | 'medium' | 'hard' for the CPU brain (ignored in versus).
 */
export function createFight({ stage, mode, p1Id, p2Id, difficulty = 'medium', seed = 1 }) {
  const cx = FIELD.width / 2;
  const fight = {
    stage, mode, difficulty, seed,
    round: 1, phase: 'intro', phaseTime: 0,
    timer: ROUND_SECONDS, hitstop: 0, shake: 0, flash: 0, flashColor: '#ffffff',
    fighters: [
      makeFighter(fighterById(p1Id), cx - SPAWN_GAP / 2, 1),
      makeFighter(fighterById(p2Id), cx + SPAWN_GAP / 2, -1),
    ],
    sparks: [], floats: [], rain: [],
    roundWinner: -1, matchWinner: -1, timeUp: false, draw: false,
    log: [],
  };
  return fight;
}

function addSpark(fight, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    fight.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.28 + Math.random() * 0.2, max: 0.48, color, size: 3 + Math.random() * 4 });
  }
}

function addFloat(fight, x, y, text, color, size) {
  fight.floats.push({ x, y, text, color, size: size || 26, life: 0.9, max: 0.9 });
}

function hitPoint(attacker, defender) {
  const front = attacker.x + attacker.facing * (attacker.def.width / 2);
  return { x: front + attacker.facing * 20, y: defender.y - defender.def.height * 0.62 };
}

function startMove(fighter, move) {
  fighter.state = F_ATTACK;
  fighter.stateTime = 0;
  fighter.move = move;
  fighter.moveHit = false;
  fighter.moveHits = 0;
  fighter.hitTimer = 0;
  fighter.lastMoveName = move.name;
  fighter.lastMoveData = move;
}

function endMove(fighter) {
  fighter.state = F_IDLE;
  fighter.stateTime = 0;
  fighter.move = null;
  fighter.vx = 0;
}

function canAct(fighter) {
  return fighter.state === F_IDLE || fighter.state === F_WALK || fighter.state === F_CROUCH || fighter.state === F_BLOCK;
}

/** True when the fighter is holding away from the opponent (a block attempt). */
function holdingBack(fighter, foe, input) {
  const away = foe.x > fighter.x ? input.left : input.right;
  return away;
}

function applyHit(fight, attacker, defender, move, blocked) {
  const foe = defender;
  const dmg = Math.max(1, Math.round(move.damage * attacker.def.damageScale));
  const point = hitPoint(attacker, defender);
  if (blocked) {
    const chip = Math.max(1, Math.round(dmg * 0.1));
    foe.hp = Math.max(1, foe.hp - chip);
    foe.state = F_BLOCKSTUN;
    foe.stateTime = 0;
    foe.stunTime = move.blockstun;
    foe.vx = attacker.facing * 220;
    attacker.meter = Math.min(100, attacker.meter + METER.onBlock);
    foe.meter = Math.min(100, foe.meter + METER.onBlock / 2);
    addSpark(fight, point.x, point.y, '#7fd4ff', 6, 260);
    addFloat(fight, point.x, point.y - 30, 'BLOCK', '#7fd4ff', 20);
    return EVENT_BLOCK;
  }
  foe.hp = Math.max(0, foe.hp - dmg);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  foe.meter = Math.min(100, foe.meter + METER.onHurt);
  attacker.combo = attacker.comboTimer > 0 ? attacker.combo + 1 : 1;
  attacker.comboTimer = COMBO_WINDOW;
  const color = move.id === 'special' ? '#ffd94c' : '#ffe9a8';
  addSpark(fight, point.x, point.y, color, move.id === 'special' ? 22 : 12, 520);
  addFloat(fight, point.x, point.y - 34, `-${dmg}`, '#ffffff', 26);
  if (attacker.combo >= 2) addFloat(fight, point.x, point.y - 64, `${attacker.combo} HIT COMBO`, '#ffd94c', 24);
  if (move.knockdown || foe.hp <= 0) {
    foe.state = F_DOWN;
    foe.stateTime = 0;
    foe.stunTime = move.hitstun;
    foe.vx = attacker.facing * move.knockback;
    foe.vy = -260;
    foe.airborne = true;
  } else {
    foe.state = F_HITSTUN;
    foe.stateTime = 0;
    foe.stunTime = move.hitstun;
    foe.vx = attacker.facing * move.knockback;
  }
  fight.hitstop = Math.max(fight.hitstop, move.id === 'special' ? HITSTOP.special : move.damage >= 12 ? HITSTOP.heavy : HITSTOP.light);
  fight.shake = Math.max(fight.shake, move.id === 'special' ? 14 : move.damage >= 12 ? 9 : 5);
  return EVENT_HIT;
}

/** One active-frame hit check for the attacker's current move. */
function checkAttackHit(fight, attacker, defender) {
  const move = attacker.move;
  if (!move || attacker.moveHit && !(move.hits && attacker.moveHits < move.hits)) return EVENT_NONE;
  const gap = Math.abs(defender.x - attacker.x) - (attacker.def.width + defender.def.width) / 2;
  if (gap > move.range) return EVENT_NONE;
  if (defender.state === F_DOWN || defender.state === F_KO) return EVENT_NONE;
  if (defender.airborne && move.kind === 'low') return EVENT_NONE;
  // A special's extra hits re-arm on a short timer inside the active window.
  if (move.hits && attacker.moveHits > 0) {
    if (attacker.hitTimer > 0) return EVENT_NONE;
    attacker.hitTimer = 0.12;
  }
  const facingFoe = (defender.x - attacker.x) * attacker.facing > 0;
  if (!facingFoe) return EVENT_NONE;
  const blocked = defender.blocking && (move.kind !== 'low' || defender.crouching);
  attacker.moveHit = true;
  attacker.moveHits += 1;
  let event = applyHit(fight, attacker, defender, move, blocked);
  if (move.id === 'special') event |= EVENT_SPECIAL;
  if (move.knockdown && !blocked) event |= EVENT_SWEEP;
  return event;
}

function updateFighter(fight, fighter, foe, input, dt) {
  fighter.stateTime += dt;
  fighter.dashCooldown = Math.max(0, fighter.dashCooldown - dt);
  fighter.comboTimer = Math.max(0, fighter.comboTimer - dt);
  if (fighter.comboTimer === 0) fighter.combo = 0;

  // Face the opponent whenever free to act.
  if (canAct(fighter) || fighter.state === F_JUMP) fighter.facing = foe.x >= fighter.x ? 1 : -1;

  fighter.blocking = false;
  fighter.crouching = false;

  switch (fighter.state) {
    case F_IDLE:
    case F_WALK:
    case F_CROUCH:
    case F_BLOCK: {
      const back = holdingBack(fighter, foe, input);
      if (back && !input.down) {
        fighter.state = F_BLOCK;
        fighter.blocking = true;
      } else if (input.down) {
        fighter.state = F_CROUCH;
        fighter.crouching = true;
        fighter.blocking = back;
      } else {
        fighter.state = F_IDLE;
      }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (fighter.state !== F_BLOCK && dir !== 0) {
        fighter.state = F_WALK;
        fighter.vx = dir * fighter.def.walkSpeed * (fighter.state === F_CROUCH ? 0.4 : 1);
      } else {
        fighter.vx = 0;
      }
      if (input.up && fighter.state !== F_BLOCK) {
        fighter.state = F_JUMP;
        fighter.stateTime = 0;
        fighter.vy = -fighter.def.jumpSpeed;
        fighter.airborne = true;
        fighter.vx = dir * fighter.def.walkSpeed * 0.8;
      } else if (input.dash && fighter.dashCooldown <= 0) {
        fighter.state = F_DASH;
        fighter.stateTime = 0;
        fighter.dashCooldown = DASH_COOLDOWN;
        fighter.vx = (input.left && !input.right ? -1 : 1) * DASH_SPEED * fighter.facing;
      } else if (input.special && fighter.meter >= SPECIAL_COST) {
        fighter.meter -= SPECIAL_COST;
        fight.flash = 0.18;
        fight.flashColor = '#ffd94c';
        startMove(fighter, fighter.def.special);
        return EVENT_SPECIAL;
      } else if (input.jab) startMove(fighter, fighter.def.moves.jab);
      else if (input.cross) startMove(fighter, fighter.def.moves.cross);
      else if (input.lowKick) startMove(fighter, fighter.def.moves.lowKick);
      else if (input.spinKick) startMove(fighter, fighter.def.moves.spinKick);
      else if (input.sweep) startMove(fighter, fighter.def.moves.sweep);
      break;
    }
    case F_ATTACK: {
      const move = fighter.move;
      const total = move.startup + move.active + move.recovery;
      if (fighter.stateTime < move.startup) {
        fighter.vx = fighter.facing * (move.lunge || 0) * 0.4;
      } else if (fighter.stateTime < move.startup + move.active) {
        fighter.vx = fighter.facing * (move.lunge || 0) * 0.25;
        if (fighter.hitTimer > 0) fighter.hitTimer -= dt;
        return checkAttackHit(fight, fighter, foe);
      } else if (fighter.stateTime >= total) {
        endMove(fighter);
      } else {
        fighter.vx = 0;
      }
      break;
    }
    case F_JUMP: {
      fighter.vy += GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.airborne = false;
        fighter.state = F_IDLE;
        fighter.stateTime = 0;
      }
      break;
    }
    case F_DASH: {
      if (fighter.stateTime >= DASH_TIME) {
        fighter.state = F_IDLE;
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
      break;
    }
    case F_HITSTUN: {
      if (fighter.stateTime >= (fighter.stunTime || 0.3)) {
        fighter.state = F_IDLE;
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
      break;
    }
    case F_BLOCKSTUN: {
      if (fighter.stateTime >= 0.22) {
        fighter.state = F_IDLE;
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
      break;
    }
    case F_DOWN: {
      fighter.vy += GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.airborne = false;
        fighter.vx *= 0.8;
      }
      if (fighter.stateTime >= KNOCKDOWN_SECONDS && fighter.hp > 0) {
        fighter.state = F_IDLE;
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
      break;
    }
    case F_KO:
    case F_WIN:
      fighter.vx = 0;
      break;
    default:
      break;
  }

  // Remember how long this hitstun lasts: set at hit time via a stored value.
  return EVENT_NONE;
}

/** Put both fighters back at their spawn points with full health for a new round. */
function resetRound(fight) {
  const cx = FIELD.width / 2;
  fight.fighters.forEach((fighter, i) => {
    fighter.x = cx + (i === 0 ? -SPAWN_GAP / 2 : SPAWN_GAP / 2);
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = i === 0 ? 1 : -1;
    fighter.hp = 100;
    fighter.meter = 0;
    fighter.state = F_IDLE;
    fighter.stateTime = 0;
    fighter.move = null;
    fighter.airborne = false;
    fighter.combo = 0;
    fighter.comboTimer = 0;
  });
  fight.timer = ROUND_SECONDS;
  fight.sparks = [];
  fight.floats = [];
  fight.roundWinner = -1;
  fight.timeUp = false;
  fight.draw = false;
}

function endRound(fight, winnerIndex, timeUp) {
  fight.phase = 'roundEnd';
  fight.phaseTime = 0;
  fight.roundWinner = winnerIndex;
  fight.timeUp = timeUp;
  const loser = winnerIndex >= 0 ? fight.fighters[1 - winnerIndex] : null;
  if (loser) {
    loser.state = F_KO;
    loser.stateTime = 0;
    loser.vx = 0;
  }
  if (winnerIndex >= 0) {
    const winner = fight.fighters[winnerIndex];
    winner.roundsWon += 1;
    winner.wins += 1;
    if (winner.roundsWon < ROUNDS_TO_WIN) {
      winner.state = F_WIN;
      winner.stateTime = 0;
    }
  }
  fight.flash = 0.25;
  fight.flashColor = '#ffffff';
  return EVENT_KO;
}

function stepParticles(fight, dt) {
  for (let i = fight.sparks.length - 1; i >= 0; i -= 1) {
    const s = fight.sparks[i];
    s.life -= dt;
    if (s.life <= 0) { fight.sparks.splice(i, 1); continue; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 900 * dt;
  }
  for (let i = fight.floats.length - 1; i >= 0; i -= 1) {
    const f = fight.floats[i];
    f.life -= dt;
    f.y -= 42 * dt;
    if (f.life <= 0) fight.floats.splice(i, 1);
  }
  fight.shake = Math.max(0, fight.shake - 40 * dt);
  fight.flash = Math.max(0, fight.flash - dt);
}

/**
 * Advance the fight one fixed step. `inputs` is [inputP1, inputP2] in blankInput() shape.
 * Returns an event bitmask for sound and announcements.
 */
export function stepFight(fight, inputs, dt = STEP) {
  let events = EVENT_NONE;
  fight.phaseTime += dt;
  stepParticles(fight, dt);

  if (fight.phase === 'intro') {
    if (fight.phaseTime >= 1.5) {
      fight.phase = 'fight';
      fight.phaseTime = 0;
      events |= EVENT_ROUND;
    }
    return events;
  }
  if (fight.phase === 'roundEnd') {
    if (fight.phaseTime >= 2.4) {
      const winner = fight.fighters[fight.roundWinner];
      if (fight.roundWinner >= 0 && winner.roundsWon >= ROUNDS_TO_WIN) {
        fight.phase = 'matchEnd';
        fight.phaseTime = 0;
        fight.matchWinner = fight.roundWinner;
        return events | EVENT_MATCH;
      }
      fight.round += 1;
      resetRound(fight);
      fight.phase = 'intro';
      fight.phaseTime = 0;
      return events | EVENT_ROUND;
    }
    return events;
  }
  if (fight.phase === 'matchEnd') return events;

  // Fight phase.
  fight.timer = Math.max(0, fight.timer - dt);
  if (fight.hitstop > 0) {
    fight.hitstop -= dt;
    return events;
  }

  const [a, b] = fight.fighters;
  const ea = updateFighter(fight, a, b, inputs[0], dt);
  const eb = updateFighter(fight, b, a, inputs[1], dt);
  events |= ea | eb;

  // Body push: fighters cannot overlap.
  const gap = b.x - a.x;
  const minGap = MIN_GAP;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }

  // Move, clamp to the arena, and apply knockback decay.
  for (const fighter of fight.fighters) {
    if (fighter.state !== F_JUMP && fighter.state !== F_DOWN) fighter.x += fighter.vx * dt;
    else if (fighter.state === F_DOWN) fighter.x += fighter.vx * dt * 0.6;
    else fighter.x += fighter.vx * dt;
    fighter.x = Math.max(ARENA.left, Math.min(ARENA.right, fighter.x));
    if (fighter.state === F_HITSTUN || fighter.state === F_BLOCKSTUN) fighter.vx *= 0.86;
  }

  // A fighter at zero health ends the round.
  if (a.hp <= 0 || b.hp <= 0) {
    const winner = a.hp <= 0 && b.hp <= 0 ? -1 : a.hp > 0 ? 0 : 1;
    if (winner === -1) {
      fight.draw = true;
      return endRound(fight, -1, false) | events;
    }
    return endRound(fight, winner, false) | events;
  }
  if (fight.timer <= 0) {
    const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    if (winner === -1) {
      fight.draw = true;
      return endRound(fight, -1, true) | events;
    }
    return endRound(fight, winner, true) | events;
  }
  return events;
}

/** The banner text for the current phase, for the renderer. */
export function phaseBanner(fight) {
  if (fight.phase === 'intro') return fight.phaseTime < 0.9 ? `ROUND ${fight.round}` : 'FIGHT!';
  if (fight.phase === 'roundEnd') {
    if (fight.draw) return 'DRAW';
    if (fight.timeUp) return 'TIME UP';
    return 'K.O.!';
  }
  if (fight.phase === 'matchEnd') {
    const winner = fight.fighters[fight.matchWinner];
    return winner ? `${winner.def.name} WINS!` : 'DRAW';
  }
  return '';
}
