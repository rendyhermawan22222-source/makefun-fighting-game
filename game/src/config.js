// Every tuning number, colour and stage in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 606 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the fighter with more health when it hits zero takes the round. */
export const ROUND_SECONDS = 99;

/** Rounds to win the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

/** How far apart the fighters stand when a round starts. */
export const SPAWN_GAP = 340;

/** The closest the fighters may stand to each other (body push). */
export const MIN_GAP = 64;

/** Arena walls: fighters cannot walk past these x positions. */
export const ARENA = { left: 70, right: 1210 };

/** Hitstop: the whole fight freezes this long (seconds) on a clean hit, longer on a special. */
export const HITSTOP = { light: 0.05, heavy: 0.09, special: 0.14 };

/** Meter gained by landing a hit, taking a hit, and blocking one. */
export const METER = { onHit: 14, onHurt: 8, onBlock: 6 };

/** A special costs a full meter. */
export const SPECIAL_COST = 100;

/** Combo window: hits chained inside this many seconds after the last one count as one combo. */
export const COMBO_WINDOW = 1.4;

/** Frames of invulnerability after a knockdown before the fighter can act again. */
export const KNOCKDOWN_SECONDS = 0.9;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'silat-arena.best';

/**
 * The three selectable stages. Each has its own sky, light, floor and silhouette skyline, so
 * the same fight reads differently in each one. `rain` adds falling rain; `torches` adds flame
 * flicker; `crowd` adds a cheering crowd silhouette along the floor.
 */
export const STAGES = [
  {
    id: 'borobudur',
    name: 'Borobudur Dawn',
    place: 'Magelang, Central Java — sunrise over the stupas',
    sky: ['#2b1d4e', '#7a3b6e', '#e8835a', '#f7c873'],
    sun: { x: 640, y: 210, r: 58, color: '#ffd98a' },
    haze: '#e8835a',
    floor: '#4a2f3a',
    floorLine: '#6b4250',
    accent: '#f7c873',
    rain: false,
    torches: false,
    crowd: true,
    silhouette: 'stupas',
  },
  {
    id: 'jakarta',
    name: 'Jakarta Rooftop Rain',
    place: 'Sudirman, Jakarta — monsoon rain over the towers',
    sky: ['#0d1626', '#16283f', '#24405e', '#3a5a7d'],
    sun: { x: 980, y: 130, r: 34, color: '#cfe3f5' },
    haze: '#24405e',
    floor: '#1c2733',
    floorLine: '#31465c',
    accent: '#7fd4ff',
    rain: true,
    torches: false,
    crowd: false,
    silhouette: 'skyline',
  },
  {
    id: 'bali',
    name: 'Bali Temple Night',
    place: 'Uluwatu, Bali — torchlight under the temple gates',
    sky: ['#070b1e', '#141b3d', '#2c2350', '#5b2a52'],
    sun: { x: 300, y: 150, r: 44, color: '#f5e6c8' },
    haze: '#2c2350',
    floor: '#241a2e',
    floorLine: '#43345a',
    accent: '#ff9e57',
    rain: false,
    torches: true,
    crowd: true,
    silhouette: 'gates',
  },
];

export const PALETTE = {
  backdrop: '#0c0e14',
  panel: 'rgba(12, 14, 22, 0.92)',
  panelEdge: '#f7c873',
  text: '#f4efe4',
  muted: '#a9a294',
  gold: '#f7c873',
  red: '#e5534b',
  teal: '#39c2b0',
  shadow: 'rgba(0, 0, 0, 0.35)',
  spark: '#ffe9a8',
  sparkHot: '#ff7a3c',
  meter: '#39c2b0',
  meterFull: '#ffd94c',
  hpHigh: '#58d68d',
  hpMid: '#f7c873',
  hpLow: '#e5534b',
};
