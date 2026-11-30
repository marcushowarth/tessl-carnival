import { describe, expect, it } from 'vitest';
import { createSnowflakes, SNOW_MARGIN, snowflakePosition, type Snowflake } from './snow';
import { seededRandom } from './world';

const flake: Snowflake = { x: 0.5, phase: 0, size: 1, speed: 20, sway: 4 };

describe('snowflakePosition', () => {
  it('starts just above the view and falls at its speed', () => {
    expect(snowflakePosition(flake, 0, 400, 300)).toEqual({ x: 200, y: -SNOW_MARGIN });
    expect(snowflakePosition(flake, 2, 400, 300).y).toBeCloseTo(40 - SNOW_MARGIN);
  });

  it('starts again at the top once it falls past the bottom', () => {
    const fall = 300 + SNOW_MARGIN * 2;
    const before = snowflakePosition(flake, (fall - 1) / flake.speed, 400, 300);
    const after = snowflakePosition(flake, (fall + 1) / flake.speed, 400, 300);
    expect(before.y).toBeCloseTo(300 + SNOW_MARGIN - 1);
    expect(after.y).toBeCloseTo(1 - SNOW_MARGIN);
  });

  it('sways side to side by at most its sway', () => {
    for (let t = 0; t < 20; t += 0.37) {
      const { x } = snowflakePosition(flake, t, 400, 300);
      expect(Math.abs(x - 200)).toBeLessThanOrEqual(flake.sway + 1e-9);
    }
  });

  it('keeps every flake inside the view, whatever the time', () => {
    const flakes = createSnowflakes(50, seededRandom(7));
    for (const f of flakes) {
      for (const t of [0, 1.5, 33, 1000]) {
        const { x, y } = snowflakePosition(f, t, 320, 240);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(320);
        expect(y).toBeGreaterThanOrEqual(-SNOW_MARGIN);
        expect(y).toBeLessThan(240 + SNOW_MARGIN);
      }
    }
  });

  it('wraps a flake at the edge round to the other side', () => {
    const edge = { ...flake, x: 0, phase: 0.75 };
    const { x } = snowflakePosition(edge, 0, 400, 300);
    expect(x).toBeCloseTo(400 - edge.sway);
  });
});

describe('createSnowflakes', () => {
  it('makes nearer flakes bigger and faster', () => {
    const flakes = createSnowflakes(40, seededRandom(3));
    expect(flakes).toHaveLength(40);
    const bySize = [...flakes].sort((a, b) => a.size - b.size);
    expect(bySize.map((f) => f.speed)).toEqual(
      [...bySize.map((f) => f.speed)].sort((a, b) => a - b),
    );
  });
});
