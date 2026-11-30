/* NOTE: a small seeded generator (mulberry32): the same seed always gives the
 * same sequence, so a test case can be shared or made again from its seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* NOTE: a fresh seed for the "New seed" button (the only place that is not
 * deterministic) */
export const newSeed = (): number => Math.floor(Math.random() * 1_000_000_000);
