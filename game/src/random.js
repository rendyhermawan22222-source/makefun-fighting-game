// A small seeded random source, so a screenshot staged with ?seed=N always plays the same
// fight. Mulberry32: cheap, deterministic, and good enough for sparks, rain and crowd bob.

export function createRandom(seed) {
  let value = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Next float in [min, max). */
    range(min, max) {
      return min + (max - min) * this.next();
    },
    /** Next integer in [min, max]. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** True with the given probability. */
    chance(p) {
      return this.next() < p;
    },
    /** Pick one element of an array. */
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
