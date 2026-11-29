// The screenshot scenes behind ?shot=start|play|end|stage. Each one plays the real fight
// forward from a fresh world for a fixed number of steps, steered by a small scripted driver
// (walk in, trade blows, fire the special when the meter is full), so the frame is what a
// real game looks like and the same seed always gives the same frame.

import { createFight, stepFight, blankInput, F_ATTACK } from './world.js';
import { STEP } from './config.js';

/** The scripted driver: P1 walks in and works through its move list; P2 blocks and counters. */
function scriptedInputs(fight, step) {
  const [a, b] = fight.fighters;
  const i1 = blankInput();
  const i2 = blankInput();
  const dist = Math.abs(b.x - a.x);
  const toward1 = a.x < b.x;
  if (dist > 190) {
    i1.right = toward1;
    i1.left = !toward1;
  } else {
    const cycle = Math.floor(step / 16) % 5;
    if (cycle === 0) i1.jab = true;
    else if (cycle === 1) i1.cross = true;
    else if (cycle === 2) i1.lowKick = true;
    else if (cycle === 3) { if (a.meter >= 100) i1.special = true; else i1.spinKick = true; }
    else i1.spinKick = true;
  }
  const toward2 = b.x > a.x;
  if (dist > 210) {
    i2.left = toward2;
    i2.right = !toward2;
  } else if (step % 47 < 12) {
    // P2 holds a block for a stretch, crouching against low attacks.
    i2.left = toward2;
    i2.right = !toward2;
    if (step % 3 === 0) i2.down = true;
  } else if (step % 29 === 0) {
    i2.cross = true;
  } else if (step % 53 === 0) {
    i2.lowKick = true;
  }
  return [i1, i2];
}

function isSpecialFiring(fighter) {
  return fighter.state === F_ATTACK && fighter.move && fighter.move.id === 'special'
    && fighter.stateTime >= fighter.move.startup
    && fighter.stateTime < fighter.move.startup + fighter.move.active;
}

/**
 * Stage the named scene and return the fight to draw. `start` has no fight (title screen).
 * `play` stops the moment P1's special is firing into P2; `end` stops just after the K.O.;
 * `stage` is a mid-fight frame on the rainy Jakarta rooftop.
 */
export function stageShot(name, seed) {
  if (name === 'start') return { screen: 'title', fight: null };
  if (name === 'stage') {
    const fight = createFight({ stage: 'jakarta', mode: 'versus', p1Id: 'sari', p2Id: 'raka', seed });
    fight.fighters[0].meter = 100;
    for (let step = 0; step < 8 / STEP; step += 1) {
      stepFight(fight, scriptedInputs(fight, step));
      if (fight.phase === 'roundEnd' || fight.phase === 'matchEnd') break;
    }
    // Let the K.O. flash fade so the frame is vivid, not washed out.
    if (fight.phase === 'roundEnd') {
      for (let extra = 0; extra < 24; extra += 1) stepFight(fight, [blankInput(), blankInput()]);
    }
    return { screen: 'play', fight };
  }
  if (name === 'end') {
    const fight = createFight({ stage: 'bali', mode: 'versus', p1Id: 'raka', p2Id: 'sari', seed });
    fight.fighters[0].meter = 100;
    fight.fighters[1].hp = 16;
    for (let step = 0; step < 20 / STEP; step += 1) {
      stepFight(fight, scriptedInputs(fight, step));
      if (fight.phase === 'roundEnd') {
        for (let extra = 0; extra < 30; extra += 1) stepFight(fight, [blankInput(), blankInput()]);
        break;
      }
    }
    return { screen: 'play', fight };
  }
  // 'play': Borobudur dawn, stop on the special.
  const fight = createFight({ stage: 'borobudur', mode: 'versus', p1Id: 'raka', p2Id: 'sari', seed });
  fight.fighters[0].meter = 100;
  for (let step = 0; step < 12 / STEP; step += 1) {
    stepFight(fight, scriptedInputs(fight, step));
    if (isSpecialFiring(fight.fighters[0]) && fight.fighters[1].hp < 100) return { screen: 'play', fight };
    if (fight.phase === 'roundEnd' || fight.phase === 'matchEnd') break;
  }
  return { screen: 'play', fight };
}
