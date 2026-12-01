// VOID SALVAGE — rng.js
// Deterministic seeded RNG (mulberry32). No Math.random anywhere in gameplay.
export function createRng(seed) {
  let a = seed >>> 0;
  function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) { return min + next() * (max - min); },
    int(min, max) { return Math.floor(this.range(min, max + 1)); },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    angle() { return next() * Math.PI * 2; },
    // Fork a child stream that stays deterministic from the parent's state.
    fork(salt) {
      let h = (a ^ Math.imul(salt + 1, 0x9E3779B1)) >>> 0;
      return createRng(h);
    },
  };
}
