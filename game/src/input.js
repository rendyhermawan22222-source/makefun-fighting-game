// Keyboard and pointer input for two players on one keyboard, plus the menu keys.
// Held keys give directions; attack presses are edge-triggered and queued, so a press between
// two fixed steps is never lost and never counted twice.

import { blankInput } from './world.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BACK = 4;
export const ACTION_UP = 8;
export const ACTION_DOWN = 16;

/** P1: WASD to move, F G H J K to strike, L for the special, Shift to dash. */
const P1_KEYS = {
  left: new Set(['KeyA']), right: new Set(['KeyD']),
  up: new Set(['KeyW']), down: new Set(['KeyS']),
  jab: new Set(['KeyF']), cross: new Set(['KeyG']), lowKick: new Set(['KeyH']),
  spinKick: new Set(['KeyJ']), sweep: new Set(['KeyK']), special: new Set(['KeyL']),
  dash: new Set(['ShiftLeft']),
};

/** P2: arrows to move, numpad to strike, Enter for the special, right Shift to dash. */
const P2_KEYS = {
  left: new Set(['ArrowLeft']), right: new Set(['ArrowRight']),
  up: new Set(['ArrowUp']), down: new Set(['ArrowDown']),
  jab: new Set(['Numpad1']), cross: new Set(['Numpad2']), lowKick: new Set(['Numpad3']),
  spinKick: new Set(['Numpad0']), sweep: new Set(['NumpadDecimal']), special: new Set(['NumpadEnter']),
  dash: new Set(['ShiftRight']),
};

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

function bindKeys(def) {
  const held = { left: false, right: false, up: false, down: false };
  const pressed = { jab: false, cross: false, lowKick: false, spinKick: false, sweep: false, special: false, dash: false };
  return {
    held, pressed,
    keyDown(code) {
      for (const [name, set] of Object.entries(def)) {
        if (!set.has(code)) continue;
        if (name in held) held[name] = true;
        else if (!pressed[name]) pressed[name] = true;
        return true;
      }
      return false;
    },
    keyUp(code) {
      for (const [name, set] of Object.entries(def)) {
        if (!set.has(code)) continue;
        if (name in held) held[name] = false;
        return true;
      }
      return false;
    },
    releaseAll() {
      for (const key of Object.keys(held)) held[key] = false;
    },
  };
}

export function createInput(target) {
  const p1 = bindKeys(P1_KEYS);
  const p2 = bindKeys(P2_KEYS);
  let actions = 0;
  /** On the select screens the menu keys win over the fighter keys; in a fight the reverse. */
  let menuMode = true;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) { event.preventDefault(); return; }
    if (menuMode) {
      // Menu keys first: the arrows and W/S are also fighter keys, and on the select
      // screens the menu must win.
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
      else if (UP.has(event.code)) actions |= ACTION_UP;
      else if (DOWN.has(event.code)) actions |= ACTION_DOWN;
      else if (event.code === 'Backspace') actions |= ACTION_BACK;
      else if (p1.keyDown(event.code) || p2.keyDown(event.code)) { event.preventDefault(); return; }
      else return;
    } else {
      if (p1.keyDown(event.code) || p2.keyDown(event.code)) { event.preventDefault(); return; }
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
      else if (UP.has(event.code)) actions |= ACTION_UP;
      else if (DOWN.has(event.code)) actions |= ACTION_DOWN;
      else if (event.code === 'Backspace') actions |= ACTION_BACK;
      else return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    p1.keyUp(event.code);
    p2.keyUp(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    p1.releaseAll();
    p2.releaseAll();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  function takePlayer(player) {
    const input = blankInput();
    input.left = player.held.left;
    input.right = player.held.right;
    input.up = player.held.up;
    input.down = player.held.down;
    for (const key of Object.keys(player.pressed)) {
      input[key] = player.pressed[key];
      player.pressed[key] = false;
    }
    return input;
  }

  return {
    /** Whether the menu keys (arrows, W/S) win over the fighter keys right now. */
    setMenuMode(value) {
      menuMode = value;
    },
    /** One blankInput per player: held directions plus this step's attack presses. */
    takeFightInputs() {
      return [takePlayer(p1), takePlayer(p2)];
    },
    /** One-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

/** The control card shown on the title, pause and training screens. */
export const CONTROLS_TEXT = [
  'P1 — RAKA: A/D move · W jump · S crouch · F jab · G cross · H low kick · J spin kick · K sweep · L special · Shift dash',
  'P2 — SARI: ←/→ move · ↑ jump · ↓ crouch · Num1 jab · Num2 cross · Num3 low kick · Num0 spin kick · Num. sweep · NumEnter special · Shift dash',
  'Hold AWAY from your opponent to block (crouch-block stops low kicks) · P / Esc pauses · Enter confirms',
];
