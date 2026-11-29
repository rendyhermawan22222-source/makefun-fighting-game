// Boot and the one loop: input is read every frame, the fight advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between screens: title, mode select, stage select, fighter select, fight,
// paused, and the match-end banner. ?seed=N fixes the screenshot staging. ?shot=start|play|
// end|stage (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STAGES, STEP } from './config.js';
import { ROSTER } from './fighters.js';
import { createAudio } from './audio.js';
import { createFight, stepFight, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SPECIAL, EVENT_SWEEP } from './world.js';
import { createAi, DIFFICULTY_ORDER } from './ai.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_DOWN, ACTION_PAUSE, ACTION_UP, createInput } from './input.js';
import { createRenderer, SCREEN_FIGHTER, SCREEN_MODE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_STAGE, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

const ui = {
  screen: SCREEN_TITLE,
  menuIndex: 0,
  stageIndex: 0,
  p1Index: 0,
  p2Index: 1,
  pickingP2: false,
  mode: 'versus',
  difficulty: 'medium',
  difficultyIndex: 1,
  fight: null,
  ai: null,
  matchesWon: 0,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function startFight() {
  const p1 = ROSTER[ui.p1Index];
  const p2 = ROSTER[ui.p2Index];
  ui.fight = createFight({
    stage: STAGES[ui.stageIndex].id,
    mode: ui.mode,
    p1Id: p1.id,
    p2Id: p2.id,
    difficulty: ui.difficulty,
    seed,
  });
  ui.ai = ui.mode === 'cpu' ? createAi(ui.difficulty, createRandom(seed + 7)) : null;
  ui.screen = SCREEN_PLAY;
  announce(`Round 1. ${p1.name} versus ${p2.name}, ${STAGES[ui.stageIndex].name}.`);
}

function backToTitle() {
  ui.fight = null;
  ui.ai = null;
  ui.screen = SCREEN_TITLE;
  ui.pickingP2 = false;
  announce('Silat Arena. Press Enter or click to begin.');
}

function runShot(name) {
  const scene = stageShot(name, seed);
  if (scene.screen === 'title') {
    ui.screen = SCREEN_TITLE;
  } else {
    ui.fight = scene.fight;
    ui.screen = SCREEN_PLAY;
  }
  let painted = 0;
  function paint() {
    renderer.draw(ui, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Edge detection for the P1 left/right keys on the select screens.
  let prevLeft = false;
  let prevRight = false;

  function handleMenuActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      audio.ui();
      if (ui.screen === SCREEN_TITLE) {
        ui.screen = SCREEN_MODE;
        announce('Choose your duel.');
      } else if (ui.screen === SCREEN_MODE) {
        ui.mode = renderer.MODES[ui.menuIndex].id;
        ui.screen = SCREEN_STAGE;
        announce('Choose the arena.');
      } else if (ui.screen === SCREEN_STAGE) {
        ui.screen = SCREEN_FIGHTER;
        ui.pickingP2 = false;
        announce('Choose your pendekar.');
      } else if (ui.screen === SCREEN_FIGHTER) {
        if (ui.mode === 'versus' && !ui.pickingP2) {
          ui.pickingP2 = true;
          ui.p2Index = 1 - ui.p1Index;
          announce('Player 2, choose your pendekar.');
        } else {
          if (ui.mode !== 'versus') ui.p2Index = 1 - ui.p1Index;
          startFight();
        }
      } else if (ui.screen === SCREEN_PLAY && ui.fight && ui.fight.phase === 'matchEnd') {
        startFight();
        announce('Rematch. Round 1.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (ui.screen === SCREEN_PLAY) {
        ui.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (ui.screen === SCREEN_PAUSED) {
        ui.screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (ui.screen !== SCREEN_TITLE) {
        backToTitle();
      }
      return;
    }
    if (actions & ACTION_BACK) {
      if (ui.screen !== SCREEN_TITLE) backToTitle();
      return;
    }
    if (ui.screen === SCREEN_MODE) {
      if (actions & ACTION_DOWN) ui.menuIndex = (ui.menuIndex + 1) % renderer.MODES.length;
      if (actions & ACTION_UP) ui.menuIndex = (ui.menuIndex - 1 + renderer.MODES.length) % renderer.MODES.length;
    } else if (ui.screen === SCREEN_STAGE) {
      if (actions & ACTION_DOWN) ui.stageIndex = (ui.stageIndex + 1) % STAGES.length;
      if (actions & ACTION_UP) ui.stageIndex = (ui.stageIndex - 1 + STAGES.length) % STAGES.length;
    } else if (ui.screen === SCREEN_FIGHTER && ui.mode === 'cpu') {
      if (actions & ACTION_DOWN) ui.difficultyIndex = (ui.difficultyIndex + 1) % DIFFICULTY_ORDER.length;
      if (actions & ACTION_UP) ui.difficultyIndex = (ui.difficultyIndex - 1 + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length;
      ui.difficulty = DIFFICULTY_ORDER[ui.difficultyIndex];
    }
  }

  function handleSelectKeys() {
    // Left/right on the select screens, edge-triggered from P1's held keys.
    const [p1] = input.takeFightInputs();
    const leftEdge = p1.left && !prevLeft;
    const rightEdge = p1.right && !prevRight;
    prevLeft = p1.left;
    prevRight = p1.right;
    if (ui.screen === SCREEN_STAGE) {
      if (rightEdge) ui.stageIndex = (ui.stageIndex + 1) % STAGES.length;
      if (leftEdge) ui.stageIndex = (ui.stageIndex - 1 + STAGES.length) % STAGES.length;
    } else if (ui.screen === SCREEN_FIGHTER) {
      const target = ui.pickingP2 ? 'p2Index' : 'p1Index';
      if (rightEdge) ui[target] = (ui[target] + 1) % ROSTER.length;
      if (leftEdge) ui[target] = (ui[target] - 1 + ROSTER.length) % ROSTER.length;
    }
  }

  function playSounds(events) {
    if (events & EVENT_SPECIAL) audio.special();
    else if (events & EVENT_SWEEP) audio.sweep();
    else if (events & EVENT_HIT) audio.heavy();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_KO) { audio.ko(); audio.cheer(); }
    if (events & EVENT_ROUND) audio.fight();
    if (events & EVENT_MATCH) {
      const winner = ui.fight.fighters[ui.fight.matchWinner];
      if (winner && winner === ui.fight.fighters[0]) {
        ui.matchesWon += 1;
        if (ui.matchesWon > best) { best = ui.matchesWon; saveBest(best); }
      }
      announce(`${winner ? `${winner.def.name} wins the match.` : 'Draw.'} Press Enter for a rematch.`);
    }
  }

  function step() {
    if (!ui.fight) return;
    const fight = ui.fight;
    if (fight.phase === 'matchEnd') return;
    let inputs;
    if (fight.mode === 'cpu') {
      const [p1] = input.takeFightInputs();
      const cpuInput = ui.ai.decide(fight, fight.fighters[1], fight.fighters[0], STEP);
      inputs = [p1, cpuInput];
    } else if (fight.mode === 'training') {
      inputs = input.takeFightInputs();
    } else {
      inputs = input.takeFightInputs();
    }
    const events = stepFight(fight, inputs);
    playSounds(events);
    if (events & EVENT_HIT) {
      const hurt = fight.fighters[0].hp < 100 || fight.fighters[1].hp < 100;
      if (hurt) announce(`Hit. ${fight.fighters[0].def.name} ${fight.fighters[0].hp} health, ${fight.fighters[1].def.name} ${fight.fighters[1].hp} health.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (ui.screen === SCREEN_PAUSED) {
      const actions = input.takeActions();
      if (actions & ACTION_PAUSE) {
        ui.screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (actions & ACTION_CONFIRM) {
        backToTitle();
      }
      renderer.draw(ui, now / 1000);
      accumulator = 0;
      return;
    }
    handleMenuActions();
    input.setMenuMode(ui.screen !== SCREEN_PLAY && ui.screen !== SCREEN_PAUSED);
    if (ui.screen === SCREEN_STAGE || ui.screen === SCREEN_FIGHTER) handleSelectKeys();
    if (ui.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(ui, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.screen === SCREEN_PLAY) {
      ui.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The play-test hook: the live state, for automated checks (never shown in the game).
  window.__game = {
    ui,
    get screen() { return ui.screen; },
    get fight() { return ui.fight; },
    get mode() { return ui.mode; },
  };

  announce('Silat Arena. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
