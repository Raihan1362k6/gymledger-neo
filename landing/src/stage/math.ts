export const clamp = (v: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where v sits between a and b, as 0 to 1. */
export const ramp = (v: number, a: number, b: number) =>
  clamp((v - a) / (b - a));

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export const easeOutBack = (t: number) =>
  1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;

/** Small seeded generator, so drawn textures look the same on every visit. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
