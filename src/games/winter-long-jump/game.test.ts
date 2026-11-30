import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordScore } from '../../carnival';
import {
  DRAG,
  FLIGHT_TIME,
  MAX_SPEED,
  STRIDE_BOOST,
  TAKEOFF_LINE,
  createState,
  jump,
  jumpLength,
  measureJump,
  score,
  step,
  stride,
  winterLongJump,
} from './game';

vi.mock('../../carnival', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../carnival')>()),
  recordScore: vi.fn(),
}));

describe('winter long jump: run-up', () => {
  it('starts standing still at the start of the runway', () => {
    const state = createState();
    expect(state.position).toBe(0);
    expect(state.speed).toBe(0);
    expect(state.phase).toBe('running');
    expect(score(state)).toBe(0);
  });

  it('builds speed with alternating feet', () => {
    const state = createState();
    expect(stride(state, 'left')).toBe(true);
    expect(stride(state, 'right')).toBe(true);
    expect(stride(state, 'left')).toBe(true);
    expect(state.speed).toBeCloseTo(STRIDE_BOOST * 3);
  });

  it('adds nothing for the same foot twice', () => {
    const state = createState();
    stride(state, 'left');
    expect(stride(state, 'left')).toBe(false);
    expect(state.speed).toBeCloseTo(STRIDE_BOOST);
  });

  it('never runs faster than the top speed', () => {
    const state = createState();
    for (let i = 0; i < 100; i++) stride(state, i % 2 === 0 ? 'left' : 'right');
    expect(state.speed).toBe(MAX_SPEED);
  });

  it('moves along the runway and slows down without strides', () => {
    const state = createState();
    state.speed = 5;
    step(state, 0.5);
    expect(state.speed).toBeCloseTo(5 - DRAG * 0.5);
    expect(state.position).toBeGreaterThan(0);
  });

  it('never slows below standing still', () => {
    const state = createState();
    state.speed = 0.1;
    step(state, 1);
    expect(state.speed).toBe(0);
  });
});

describe('winter long jump: distance', () => {
  it('jumps further from a faster takeoff', () => {
    expect(jumpLength(10)).toBeGreaterThan(jumpLength(8));
    expect(jumpLength(0)).toBe(0);
  });

  it('measures a jump from the line', () => {
    expect(measureJump(TAKEOFF_LINE, 10)).toBeCloseTo(jumpLength(10));
  });

  it('loses the distance between an early takeoff and the line', () => {
    expect(measureJump(TAKEOFF_LINE - 1, 10)).toBeCloseTo(jumpLength(10) - 1);
    expect(measureJump(0, 10)).toBe(0);
  });

  it('scores the distance in whole centimetres', () => {
    const state = createState();
    state.position = TAKEOFF_LINE;
    state.speed = 10;
    jump(state);
    expect(state.foul).toBe(false);
    expect(score(state)).toBe(Math.round(jumpLength(10) * 100));
  });
});

describe('winter long jump: fouls', () => {
  it('treats a takeoff past the line as a foul', () => {
    expect(measureJump(TAKEOFF_LINE + 0.01, 10)).toBeNull();
  });

  it('scores nothing for a foul jump', () => {
    const state = createState();
    state.position = TAKEOFF_LINE + 0.5;
    state.speed = MAX_SPEED;
    jump(state);
    expect(state.foul).toBe(true);
    expect(score(state)).toBe(0);
  });

  it('fouls a run that goes past the line without a jump', () => {
    const state = createState();
    state.position = TAKEOFF_LINE + 0.9;
    state.speed = 5;
    step(state, 0.1);
    expect(state.phase).toBe('over');
    expect(state.foul).toBe(true);
    expect(score(state)).toBe(0);
  });
});

describe('winter long jump: the round', () => {
  it('jumps once, and takes no strides in the air', () => {
    const state = createState();
    state.speed = 5;
    expect(jump(state)).toBe(true);
    expect(state.phase).toBe('flying');
    expect(jump(state)).toBe(false);
    expect(stride(state, 'left')).toBe(false);
  });

  it('ends the round when the jumper lands', () => {
    const state = createState();
    jump(state);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('flying');
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('over');
  });
});

describe('winter long jump: start', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(recordScore).mockClear();
  });

  it('records the score once per round', () => {
    const frames: FrameRequestCallback[] = [];
    const keys: ((event: KeyboardEvent) => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('window', {
      addEventListener: (_: string, listener: (event: KeyboardEvent) => void) =>
        keys.push(listener),
      removeEventListener: () => {},
    });
    // A 2D context whose every drawing call does nothing.
    const ctx = new Proxy({}, { get: () => () => {} });
    const canvas = {
      getContext: () => ctx,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;

    const stop = winterLongJump.start(canvas);
    let time = performance.now();
    const runFrames = (count: number) => {
      for (let i = 0; i < count; i++) {
        time += 50;
        frames.shift()?.(time);
      }
    };
    const press = (key: string) =>
      keys.forEach((listener) =>
        listener({ key, preventDefault: () => {} } as unknown as KeyboardEvent),
      );

    press(' ');
    runFrames(100);
    expect(recordScore).toHaveBeenCalledTimes(1);
    expect(recordScore).toHaveBeenCalledWith('winter-long-jump', 0);

    press(' ');
    press(' ');
    runFrames(100);
    expect(recordScore).toHaveBeenCalledTimes(2);
    stop();
  });
});
