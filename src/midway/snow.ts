import type { Point } from './world';

/**
 * Falling snow over the midway, in view pixels: the flakes stay put on screen
 * while the camera moves, like snow falling between you and the fair.
 */

export interface Snowflake {
  /** Where across the view the flake falls, from 0 to 1. */
  x: number;
  /** How far through its fall the flake starts, from 0 to 1. */
  phase: number;
  /** Radius in view pixels. */
  size: number;
  /** Fall speed in view pixels a second. */
  speed: number;
  /** How far it sways from side to side, in view pixels. */
  sway: number;
}

/** How far above and below the view a flake goes, so none pop in or out. */
export const SNOW_MARGIN = 8;

/** A fixed set of flakes, near ones bigger and faster than far ones. */
export function createSnowflakes(count: number, random: () => number): Snowflake[] {
  return Array.from({ length: count }, () => {
    const near = random();
    return {
      x: random(),
      phase: random(),
      size: 0.6 + near * 1.2,
      speed: 12 + near * 26,
      sway: 2 + random() * 6,
    };
  });
}

/**
 * Where a flake is at time `t` (seconds) in a view `w` by `h` pixels. It falls
 * from just above the top to just below the bottom, then starts again, and
 * sways and wraps side to side so it never leaves the view.
 */
export function snowflakePosition(flake: Snowflake, t: number, w: number, h: number): Point {
  const fall = h + SNOW_MARGIN * 2;
  const y = (((flake.phase * fall + t * flake.speed) % fall) + fall) % fall;
  const swing = Math.sin(t * 0.8 + flake.phase * Math.PI * 2) * flake.sway;
  const x = (((flake.x * w + swing) % w) + w) % w;
  return { x, y: y - SNOW_MARGIN };
}
