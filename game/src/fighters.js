// The roster: two pencak-silat fighters with different bodies, colours and move tables.
// Every move carries its full frame data — startup, active and recovery times, reach, damage,
// hitstun and blockstun — so a match-up can be learned and the training mode can show it.
//
// Move fields: name, startup, active, recovery (seconds), range (px from the fighter's front),
// damage, hitstun, blockstun, knockback (px/s), meter (meter gained on hit), kind
// ('high' | 'mid' | 'low'), knockdown, lunge (forward slide during startup, px/s).

export const MOVE_KINDS = { HIGH: 'high', MID: 'mid', LOW: 'low' };

/**
 * RAKA — "Harimau Betawi", the fast striker. Quicker startups and recoveries, shorter reach,
 * lower damage per hit, fastest walk. Wins by chaining jabs into a spinning kick and by
 * landing his leaping special off a whiff punish.
 */
export const RAKA = {
  id: 'raka',
  name: 'RAKA',
  title: 'Harimau Betawi',
  style: 'Fast striker — chains, whiff punishes, leaping special',
  color: '#e5534b',
  dark: '#8e2f2a',
  sash: '#f7c873',
  skin: '#c98d64',
  pants: '#2b2f3a',
  headband: '#f7c873',
  height: 168,
  width: 62,
  walkSpeed: 320,
  jumpSpeed: 760,
  damageScale: 1.0,
  moves: {
    jab: { name: 'Jab Kilat', startup: 0.07, active: 0.06, recovery: 0.09, range: 78, damage: 4, hitstun: 0.28, blockstun: 0.16, knockback: 90, meter: 10, kind: 'high', knockdown: false, lunge: 60 },
    cross: { name: 'Pukulan Silang', startup: 0.11, active: 0.06, recovery: 0.14, range: 92, damage: 7, hitstun: 0.34, blockstun: 0.20, knockback: 150, meter: 12, kind: 'mid', knockdown: false, lunge: 90 },
    lowKick: { name: 'Tendangan Rendah', startup: 0.12, active: 0.07, recovery: 0.15, range: 100, damage: 8, hitstun: 0.34, blockstun: 0.20, knockback: 140, meter: 12, kind: 'low', knockdown: false, lunge: 70 },
    spinKick: { name: 'Tendangan Putar', startup: 0.20, active: 0.10, recovery: 0.24, range: 118, damage: 12, hitstun: 0.48, blockstun: 0.28, knockback: 320, meter: 16, kind: 'mid', knockdown: false, lunge: 160 },
    sweep: { name: 'Sapuan Harimau', startup: 0.16, active: 0.08, recovery: 0.26, range: 108, damage: 9, hitstun: 0.55, blockstun: 0.24, knockback: 220, meter: 14, kind: 'low', knockdown: true, lunge: 80 },
  },
  special: {
    id: 'special',
    name: 'LOMPATAN HARIMAU',
    startup: 0.22, active: 0.16, recovery: 0.34, range: 150, damage: 24,
    hitstun: 0.70, blockstun: 0.40, knockback: 520, meter: 0, kind: 'mid',
    knockdown: true, lunge: 620,
  },
};

/**
 * SARI — "Garuda Minang", the heavy grappler. Slower startups and longer recoveries, but
 * longer reach, heavier damage, and a three-hit special. Wins by spacing with her long kicks
 * and by catching a dash with her sweep.
 */
export const SARI = {
  id: 'sari',
  name: 'SARI',
  title: 'Garuda Minang',
  style: 'Heavy grappler — long reach, big damage, three-hit special',
  color: '#39c2b0',
  dark: '#1f6f66',
  sash: '#e8b4d8',
  skin: '#a8764f',
  pants: '#3a2b4d',
  headband: '#e8b4d8',
  height: 176,
  width: 66,
  walkSpeed: 268,
  jumpSpeed: 700,
  damageScale: 1.15,
  moves: {
    jab: { name: 'Sabet Kilat', startup: 0.09, active: 0.06, recovery: 0.12, range: 84, damage: 5, hitstun: 0.30, blockstun: 0.18, knockback: 110, meter: 10, kind: 'high', knockdown: false, lunge: 50 },
    cross: { name: 'Pukulan Garuda', startup: 0.14, active: 0.07, recovery: 0.18, range: 100, damage: 9, hitstun: 0.38, blockstun: 0.22, knockback: 190, meter: 12, kind: 'mid', knockdown: false, lunge: 80 },
    lowKick: { name: 'Tendangan Bawah', startup: 0.14, active: 0.08, recovery: 0.18, range: 112, damage: 10, hitstun: 0.38, blockstun: 0.22, knockback: 170, meter: 12, kind: 'low', knockdown: false, lunge: 60 },
    spinKick: { name: 'Putaran Garuda', startup: 0.24, active: 0.11, recovery: 0.28, range: 128, damage: 15, hitstun: 0.52, blockstun: 0.30, knockback: 380, meter: 16, kind: 'mid', knockdown: false, lunge: 140 },
    sweep: { name: 'Sapuan Sayap', startup: 0.19, active: 0.09, recovery: 0.30, range: 118, damage: 11, hitstun: 0.60, blockstun: 0.26, knockback: 260, meter: 14, kind: 'low', knockdown: true, lunge: 70 },
  },
  special: {
    id: 'special',
    name: 'CAKAR GARUDA',
    startup: 0.26, active: 0.22, recovery: 0.40, range: 140, damage: 9,
    hitstun: 0.45, blockstun: 0.30, knockback: 240, meter: 0, kind: 'mid',
    knockdown: false, lunge: 420, hits: 3,
  },
};

/** The roster in select-screen order. */
export const ROSTER = [RAKA, SARI];

/** Look a fighter up by id. */
export function fighterById(id) {
  return ROSTER.find((f) => f.id === id) ?? RAKA;
}

/** Every move a fighter can throw, in the order the move list shows them. */
export function moveList(def) {
  return [
    { key: 'jab', label: 'Jab', ...def.moves.jab },
    { key: 'cross', label: 'Cross', ...def.moves.cross },
    { key: 'lowKick', label: 'Low Kick', ...def.moves.lowKick },
    { key: 'spinKick', label: 'Spinning Kick', ...def.moves.spinKick },
    { key: 'sweep', label: 'Sweep (knockdown)', ...def.moves.sweep },
    { key: 'special', label: `Special — ${def.special.name} (full meter)`, ...def.special },
  ];
}
