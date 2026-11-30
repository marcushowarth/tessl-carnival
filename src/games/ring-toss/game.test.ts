import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  POWER_SPEED,
  RINGS_PER_ROUND,
  ROWS,
  bottleAt,
  createState,
  landingY,
  power,
  step,
  toss,
  type RingTossState,
} from './game';

/** Puts a ring in the air, about to land at (x, y). */
function landRingAt(state: RingTossState, x: number, y: number) {
  state.ring = { fromX: 400, fromY: 470, toX: x, toY: y, progress: 0 };
  step(state, FLIGHT_TIME);
}

describe('ring toss', () => {
  it('starts with a full set of rings, a grid of bottles and no score', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
    expect(state.bottles.every((b) => !b.ringed)).toBe(true);
  });

  it('uses one ring per toss', () => {
    const state = createState();
    expect(toss(state, 400)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    toss(state, 400);
    expect(toss(state, 400)).toBe(false);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot toss once the rings are gone', () => {
    const state = createState();
    state.rings = 0;
    expect(toss(state, 400)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('lands the ring where the power meter says', () => {
    const state = createState();
    state.time = 0.5 / POWER_SPEED;
    expect(power(state)).toBeCloseTo(1);
    toss(state, 300);
    expect(state.ring?.toX).toBe(300);
    expect(state.ring?.toY).toBeCloseTo(landingY(1));
  });

  it('throws further with more power', () => {
    expect(landingY(1)).toBeLessThan(landingY(0.5));
    expect(landingY(0.5)).toBeLessThan(landingY(0));
  });

  it('can reach every row of bottles', () => {
    for (const row of ROWS) {
      expect(row.y).toBeGreaterThanOrEqual(landingY(1));
      expect(row.y).toBeLessThanOrEqual(landingY(0));
    }
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    landRingAt(state, bottle.x + 5, bottle.y - 5);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(true);
    expect(state.ring).toBeNull();
  });

  it('scores nothing for a ring that misses', () => {
    const state = createState();
    const bottle = state.bottles[0];
    landRingAt(state, bottle.x + NECK_RADIUS + 1, bottle.y);
    expect(state.score).toBe(0);
    expect(state.bottles.some((b) => b.ringed)).toBe(false);
  });

  it('scores bottles further back higher', () => {
    const points = ROWS.map((row) => row.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    const state = createState();
    const back = state.bottles.find((b) => b.y === ROWS[0].y)!;
    const front = state.bottles.find((b) => b.y === ROWS[ROWS.length - 1].y)!;
    expect(back.points).toBeGreaterThan(front.points);
  });

  it('lets a ringed bottle take no more rings', () => {
    const state = createState();
    const bottle = state.bottles[0];
    bottle.ringed = true;
    expect(bottleAt(state, bottle.x, bottle.y)).toBeUndefined();
    landRingAt(state, bottle.x, bottle.y);
    expect(state.score).toBe(0);
  });

  it('keeps playing while the last ring is in the air', () => {
    const state = createState();
    state.rings = 1;
    toss(state, 400);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    state.rings = 1;
    toss(state, 400);
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
    expect(toss(state, 400)).toBe(false);
  });
});
