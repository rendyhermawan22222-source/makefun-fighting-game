// The CPU opponent: a readable fighting-game brain, not a reaction cheat. It watches the
// distance, the opponent's state and its own meter, and picks one plan at a time — approach,
// poke, punish a whiff, block, retreat, or fire its special. Difficulty tunes how fast it
// decides, how often it blocks, and how cleanly it punishes.

import { blankInput } from './world.js';

/**
 * Difficulty knobs. `think` is the seconds between decisions; `blockChance` is how often it
 * holds a block when the opponent is in range and attacking; `punishChance` is how often it
 * answers a whiffed heavy move; `aggression` is how often it chooses to advance over waiting.
 */
export const DIFFICULTIES = {
  easy: { label: 'Pemula', think: 0.55, blockChance: 0.25, punishChance: 0.25, aggression: 0.45, specialChance: 0.3, mistake: 0.25 },
  medium: { label: 'Pendekar', think: 0.34, blockChance: 0.5, punishChance: 0.55, aggression: 0.62, specialChance: 0.55, mistake: 0.12 },
  hard: { label: 'Guru Silat', think: 0.20, blockChance: 0.72, punishChance: 0.85, aggression: 0.75, specialChance: 0.8, mistake: 0.04 },
};

export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];

/**
 * Create one AI brain for a fighter. Call `decide(fight, me, foe, dt)` every step; it returns
 * the input the CPU fighter should use this step.
 */
export function createAi(difficultyId, random) {
  const difficulty = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.medium;
  let thinkTimer = 0;
  let plan = 'approach';
  let planTime = 0;
  let lastFoeState = '';

  function choosePlan(fight, me, foe) {
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    // Punish a whiffed heavy move: the opponent is stuck in recovery and in range.
    const foeWhiffing = foe.state === 'attack' && foe.move && foe.stateTime > foe.move.startup + foe.move.active && distance < 220;
    if (foeWhiffing && random.next() < difficulty.punishChance) return 'punish';
    // Block an incoming attack.
    if (foe.state === 'attack' && foe.move && foe.stateTime < foe.move.startup + foe.move.active && distance < 240 && random.next() < difficulty.blockChance) return 'block';
    // Fire the special when the meter is full and the opponent is in range.
    if (me.meter >= 100 && distance < 260 && random.next() < difficulty.specialChance) return 'special';
    // A low-health CPU backs off and looks for a punish instead of rushing in.
    if (me.hp < 25 && random.next() < 0.4) return 'retreat';
    if (distance > 260) return random.next() < difficulty.aggression ? 'approach' : 'wait';
    if (distance > 150) return random.next() < 0.6 ? 'approach' : 'poke';
    return random.next() < difficulty.aggression ? 'pressure' : 'poke';
  }

  function planInput(fight, me, foe, dt) {
    const input = blankInput();
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x;
    planTime += dt;
    switch (plan) {
      case 'approach':
        if (toward) input.right = true; else input.left = true;
        if (distance > 200 && random.next() < 0.02) input.dash = true;
        if (distance < 170 && random.next() < 0.3) input.jab = true;
        break;
      case 'poke': {
        if (toward) input.right = true; else input.left = true;
        const pick = random.next();
        if (distance < 190 && pick < 0.4) input.lowKick = true;
        else if (distance < 200 && pick < 0.7) input.jab = true;
        else if (distance < 230) input.cross = true;
        break;
      }
      case 'pressure': {
        if (toward) input.right = true; else input.left = true;
        const pick = random.next();
        if (pick < 0.3) input.jab = true;
        else if (pick < 0.55) input.cross = true;
        else if (pick < 0.75) input.lowKick = true;
        else if (pick < 0.9) input.spinKick = true;
        else input.sweep = true;
        break;
      }
      case 'punish': {
        if (toward) input.right = true; else input.left = true;
        const pick = random.next();
        if (distance < 200 && pick < 0.5) input.spinKick = true;
        else if (distance < 180) input.sweep = true;
        else input.cross = true;
        break;
      }
      case 'block': {
        // Hold away from the opponent; crouch-block against a low attack.
        if (toward) input.left = true; else input.right = true;
        if (foe.move && foe.move.kind === 'low') input.down = true;
        break;
      }
      case 'retreat': {
        if (toward) input.left = true; else input.right = true;
        if (distance < 200 && random.next() < 0.2) input.dash = true;
        break;
      }
      case 'special': {
        if (toward) input.right = true; else input.left = true;
        input.special = true;
        break;
      }
      default: // 'wait'
        if (foe.state === 'attack' && distance < 200 && random.next() < 0.3) {
          if (toward) input.left = true; else input.right = true;
        }
        break;
    }
    return input;
  }

  return {
    difficulty,
    /** The CPU's input for this step. */
    decide(fight, me, foe, dt) {
      thinkTimer -= dt;
      const foeChanged = foe.state !== lastFoeState;
      lastFoeState = foe.state;
      // Reconsider faster when the opponent starts something new.
      if (thinkTimer <= 0 || (foeChanged && random.next() < 0.5)) {
        // Sometimes the CPU simply misreads the situation (more often on easy).
        if (random.next() < difficulty.mistake) plan = 'wait';
        else plan = choosePlan(fight, me, foe);
        thinkTimer = difficulty.think * (0.7 + random.next() * 0.6);
        planTime = 0;
      }
      // A plan expires quickly: a fighter that keeps walking into a corner looks broken.
      if (planTime > 1.6) {
        plan = 'wait';
        thinkTimer = 0;
      }
      return planInput(fight, me, foe, dt);
    },
  };
}
