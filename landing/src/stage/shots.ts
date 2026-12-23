import { clamp, lerp } from "./math";

/** One camera position, described by what it looks at. Angles are radians. */
export interface Shot {
  x: number;
  y: number;
  z: number;
  /** Around the subject: 0 is straight on, positive swings to the right. */
  around: number;
  above: number;
  distance: number;
  /** How far the picture is raised to clear the caption, in viewport heights. */
  lift: number;
  /** Strength of the main light: 1 is opening time, near 0 is closing time. */
  day: number;
}

const degrees = Math.PI / 180;

const shot = (
  [x, y, z]: [number, number, number],
  around: number,
  above: number,
  distance: number,
  lift: number,
  day = 1,
): Shot => ({
  x,
  y,
  z,
  around: around * degrees,
  above: above * degrees,
  distance,
  lift,
  day,
});

/* Wide shot, gate, front desk, training floor. The monitor shot is measured. */
const WIDE = [
  shot([0.15, 0.6, -0.1], -11, 33, 31, 0.12),
  shot([6.15, 1.75, -2.3], 16, 15, 12.4, 0.1),
  shot([4.55, 2.75, -1.8], 11, 11, 12, 0.1),
  shot([-5.1, 1.75, -1.2], 21, 17, 15.4, 0.1),
];

const TALL = [
  shot([2.0, 0.6, -0.6], -24, 37, 40, 0.2),
  shot([6.7, 1.7, -2.2], -22, 17, 19, 0.2),
  shot([4.5, 2.4, -1.7], 10, 14, 17.5, 0.19),
  shot([-5.6, 1.6, -1.6], 24, 20, 20, 0.2),
];

const WIDE_CLOSED = shot([0, 0.7, 0], -23, 43, 42, 0.13, 0.42);
const TALL_CLOSED = shot([0, 0.7, 0], -18, 48, 56, 0.17, 0.42);

/** 0 on landscape screens, 1 on phones, blended in between. */
export const tallness = (aspect: number) => clamp((1.15 - aspect) / 0.6);

export function mix(a: Shot, b: Shot, t: number): Shot {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    around: lerp(a.around, b.around, t),
    above: lerp(a.above, b.above, t),
    // Distances blend by ratio, so a dolly in feels even from start to end.
    distance: a.distance * (b.distance / a.distance) ** t,
    lift: lerp(a.lift, b.lift, t),
    day: lerp(a.day, b.day, t),
  };
}

export const filmShots = (aspect: number) =>
  WIDE.map((wide, i) => mix(wide, TALL[i], tallness(aspect)));

export const closedShot = (aspect: number) =>
  mix(WIDE_CLOSED, TALL_CLOSED, tallness(aspect));
