import { describe, expect, it } from 'vitest';
import { topScores } from '../../carnival';
import {
  BIG_JUMP_EVERY,
  BIG_JUMP_HEIGHT,
  BIG_JUMP_POINTS,
  BIG_JUMP_SECONDS,
  ROUND_SECONDS,
  characterAt,
  click,
  createState,
  finishRound,
  heightAt,
  isAtTop,
  isHit,
  step,
  timeLeft,
  unconference,
  type Character,
} from './game';

/** A fixed sequence, so every test builds the same crowd. */
function seeded(seed = 1) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const hopper: Character = {
  x: 400,
  ground: 300,
  hop: 20,
  period: 0.5,
  offset: 0,
  bigJumpStart: null,
  colour: 0,
};

/** A state with one character, mid big jump at its peak. */
function peakState() {
  const state = createState(seeded());
  state.characters = [{ ...hopper, bigJumpStart: 0 }];
  state.time = BIG_JUMP_SECONDS / 2;
  return state;
}

describe('unconference', () => {
  it('starts a full round with a crowd and no score', () => {
    const state = createState(seeded());
    expect(state.characters.length).toBeGreaterThanOrEqual(20);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(timeLeft(state)).toBe(ROUND_SECONDS);
  });

  it('hops the crowd at different heights and speeds', () => {
    const { characters } = createState(seeded());
    expect(new Set(characters.map((c) => c.hop)).size).toBeGreaterThan(1);
    expect(new Set(characters.map((c) => c.period)).size).toBeGreaterThan(1);
    for (const c of characters) expect(c.hop).toBeLessThan(BIG_JUMP_HEIGHT / 2);
  });

  it('hops up and lands back on the ground each period', () => {
    expect(heightAt(hopper, 0)).toBeCloseTo(0);
    expect(heightAt(hopper, hopper.period / 2)).toBeCloseTo(hopper.hop);
    expect(heightAt(hopper, hopper.period)).toBeCloseTo(0);
  });

  it('jumps much higher during a big jump, then goes back to hopping', () => {
    const jumper = { ...hopper, bigJumpStart: 1 };
    expect(heightAt(jumper, 1 + BIG_JUMP_SECONDS / 2)).toBeCloseTo(BIG_JUMP_HEIGHT);
    // 2.75 s is after the landing, at the top of an ordinary hop.
    expect(heightAt(jumper, 2.75)).toBeCloseTo(hopper.hop);
  });

  it('is at the top only near the peak of a big jump', () => {
    const jumper = { ...hopper, bigJumpStart: 0 };
    expect(isAtTop(jumper, BIG_JUMP_SECONDS / 2)).toBe(true);
    expect(isAtTop(jumper, BIG_JUMP_SECONDS * 0.05)).toBe(false);
    expect(isAtTop(jumper, BIG_JUMP_SECONDS * 1.1)).toBe(false);
    expect(isAtTop(hopper, hopper.period / 2)).toBe(false);
  });

  it('starts big jumps on a timer', () => {
    const state = createState(seeded());
    const jumping = () => state.characters.filter((c) => c.bigJumpStart !== null).length;
    step(state, BIG_JUMP_EVERY * 0.9, seeded(2));
    expect(jumping()).toBe(0);
    step(state, BIG_JUMP_EVERY * 0.2, seeded(2));
    expect(jumping()).toBe(1);
    step(state, BIG_JUMP_EVERY, seeded(3));
    expect(jumping()).toBe(2);
  });

  it('hit-tests a character where it is in the air, not where it stands', () => {
    const jumper = { ...hopper, bigJumpStart: 0 };
    const time = BIG_JUMP_SECONDS / 2;
    const feet = hopper.ground - BIG_JUMP_HEIGHT;
    expect(isHit(jumper, 400, feet - 10, time)).toBe(true);
    expect(isHit(jumper, 400, hopper.ground - 10, time)).toBe(false);
    expect(isHit(jumper, 440, feet - 10, time)).toBe(false);
  });

  it('picks the front row when characters overlap', () => {
    const state = createState(seeded());
    const back = { ...hopper, ground: 300 };
    const front = { ...hopper, ground: 320 };
    state.characters = [back, front];
    expect(characterAt(state, 400, 290)).toBe(front);
    expect(characterAt(state, 100, 290)).toBeUndefined();
  });

  it('scores clicking a character at the top of a big jump, once', () => {
    const state = peakState();
    const y = hopper.ground - BIG_JUMP_HEIGHT - 20;
    expect(click(state, 400, y)).toBe(BIG_JUMP_POINTS);
    expect(state.score).toBe(BIG_JUMP_POINTS);
    expect(state.characters[0].bigJumpStart).toBeNull();
  });

  it('costs a point to click a character that is not jumping high', () => {
    const state = createState(seeded());
    state.characters = [{ ...hopper }];
    state.score = 5;
    expect(click(state, 400, hopper.ground - 20)).toBe(-1);
    expect(state.score).toBe(4);
  });

  it('never takes the score below zero', () => {
    const state = createState(seeded());
    state.characters = [{ ...hopper }];
    expect(click(state, 400, hopper.ground - 20)).toBe(0);
    expect(state.score).toBe(0);
  });

  it('ignores a click on empty floor', () => {
    const state = createState(seeded());
    state.characters = [{ ...hopper }];
    state.score = 5;
    expect(click(state, 100, 100)).toBe(0);
    expect(state.score).toBe(5);
  });

  it('ends the round after 30 seconds and ignores clicks after it', () => {
    const state = peakState();
    state.time = 0;
    step(state, ROUND_SECONDS - 0.01);
    expect(state.phase).toBe('playing');
    step(state, 0.05);
    expect(state.phase).toBe('over');
    expect(timeLeft(state)).toBe(0);
    expect(click(state, 400, 200)).toBe(0);
  });

  it('records the score once per round', () => {
    const state = peakState();
    expect(finishRound(state)).toBe(false);
    click(state, 400, hopper.ground - BIG_JUMP_HEIGHT - 20);
    step(state, ROUND_SECONDS);
    const before = topScores(unconference.id, 100).length;
    expect(finishRound(state)).toBe(true);
    expect(finishRound(state)).toBe(false);
    const after = topScores(unconference.id, 100);
    expect(after).toHaveLength(before + 1);
    expect(after.some((entry) => entry.score === BIG_JUMP_POINTS)).toBe(true);
  });
});
