import { describe, expect, it } from 'vitest';
import { topScores } from '../../carnival';
import {
  FLASH_ZONES,
  MARKER_SPEED,
  MISS_DISTANCE,
  PERFECT_DISTANCE,
  PERFECT_POINTS,
  POSTERS,
  POSTER_SLOTS,
  SHOTS_PER_ROUND,
  choosePoster,
  christmasPhotoBooth,
  createState,
  finishRound,
  flashZone,
  posterAt,
  scoreForShot,
  snap,
  step,
} from './game';

function shootingState() {
  const state = createState();
  choosePoster(state, 0);
  return state;
}

describe('christmas photo booth', () => {
  it('starts on the poster wall with no score', () => {
    const state = createState();
    expect(state.phase).toBe('choosing');
    expect(state.poster).toBeNull();
    expect(state.score).toBe(0);
    expect(state.shots).toEqual([]);
  });

  it('offers the four film posters', () => {
    expect(POSTERS.map((p) => p.title)).toEqual([
      'Elf',
      'Home Alone',
      'The Polar Express',
      "It's a Wonderful Life",
    ]);
  });

  it('picks a poster and starts shooting', () => {
    const state = createState();
    expect(choosePoster(state, 2)).toBe(true);
    expect(state.poster).toBe('polar-express');
    expect(state.phase).toBe('shooting');
  });

  it('ignores a poster that does not exist', () => {
    const state = createState();
    expect(choosePoster(state, 4)).toBe(false);
    expect(choosePoster(state, -1)).toBe(false);
    expect(state.phase).toBe('choosing');
  });

  it('cannot change the poster once shooting has started', () => {
    const state = shootingState();
    expect(choosePoster(state, 3)).toBe(false);
    expect(state.poster).toBe('elf');
  });

  it('finds the poster under a click', () => {
    const slot = POSTER_SLOTS[1];
    expect(posterAt(slot.x + 10, slot.y + 10)).toBe(1);
    expect(posterAt(0, 0)).toBe(-1);
  });

  it('scores a perfect shot inside the flash zone', () => {
    expect(scoreForShot(0)).toBe(PERFECT_POINTS);
    expect(scoreForShot(PERFECT_DISTANCE)).toBe(PERFECT_POINTS);
    expect(scoreForShot(-PERFECT_DISTANCE)).toBe(PERFECT_POINTS);
  });

  it('scores less the further the shot is from the flash zone', () => {
    const halfway = (PERFECT_DISTANCE + MISS_DISTANCE) / 2;
    expect(scoreForShot(halfway)).toBe(PERFECT_POINTS / 2);
    expect(scoreForShot(0.1)).toBeGreaterThan(scoreForShot(0.2));
    expect(scoreForShot(MISS_DISTANCE)).toBe(0);
    expect(scoreForShot(0.9)).toBe(0);
  });

  it('moves the marker across the frame and bounces off the edges', () => {
    const state = shootingState();
    step(state, 0.5);
    expect(state.marker).toBeCloseTo(0.5 * MARKER_SPEED);
    step(state, 1 / MARKER_SPEED);
    expect(state.direction).toBe(-1);
    expect(state.marker).toBeGreaterThanOrEqual(0);
    expect(state.marker).toBeLessThanOrEqual(1);
  });

  it('keeps the marker still while choosing a poster', () => {
    const state = createState();
    step(state, 0.5);
    expect(state.marker).toBe(0);
  });

  it('scores a snap by its distance from this shot’s flash zone', () => {
    const state = shootingState();
    state.marker = FLASH_ZONES[0];
    expect(snap(state)).toBe(PERFECT_POINTS);
    expect(flashZone(state)).toBe(FLASH_ZONES[1]);
    state.marker = FLASH_ZONES[1] + MISS_DISTANCE;
    expect(snap(state)).toBe(0);
    expect(state.shots).toEqual([PERFECT_POINTS, 0]);
    expect(state.score).toBe(PERFECT_POINTS);
  });

  it('ends the round after three shots, with the sum of the shots as its score', () => {
    const state = shootingState();
    const points: number[] = [];
    for (let i = 0; i < SHOTS_PER_ROUND; i++) {
      state.marker = flashZone(state) + 0.1;
      points.push(snap(state) ?? -1);
    }
    expect(state.phase).toBe('over');
    expect(state.score).toBe(points.reduce((a, b) => a + b, 0));
    expect(snap(state)).toBeNull();
  });

  it('records the score once per round', () => {
    const state = shootingState();
    expect(finishRound(state)).toBe(false);
    state.marker = flashZone(state);
    snap(state);
    snap(state);
    snap(state);
    const before = topScores(christmasPhotoBooth.id, 100).length;
    expect(finishRound(state)).toBe(true);
    expect(finishRound(state)).toBe(false);
    const after = topScores(christmasPhotoBooth.id, 100);
    expect(after).toHaveLength(before + 1);
    expect(after.some((entry) => entry.score === state.score)).toBe(true);
  });
});
