import { describe, expect, it } from 'vitest';
import { hamsterballSunDirection } from './hamsterballSunDirection';

const goal = { minX: 10, maxX: 14, minY: -5, maxY: -4, minZ: -10, maxZ: -6 };

describe('fixed Hamsterball sunlight', () => {
  it('preserves the authored light-to-finish ray independently of player position', () => {
    expect(hamsterballSunDirection({ x: 8, y: 1, z: 0 }, goal)).toEqual({
      x: 4,
      y: -5,
      z: -8,
    });
  });

  it('keeps a downward fallback for missing light or finish data', () => {
    expect(hamsterballSunDirection(undefined, goal).y).toBeLessThan(0);
    expect(hamsterballSunDirection({ x: 8, y: 1, z: 0 }, null).y).toBeLessThan(
      0,
    );
  });

  it('does not shine upward or create a zero ray when the light is below or at the finish', () => {
    for (const y of [-10, -4]) {
      const direction = hamsterballSunDirection({ x: 12, y, z: -8 }, goal);
      expect(direction.y).toBeLessThan(0);
      expect(Math.hypot(direction.x, direction.y, direction.z)).toBeGreaterThan(
        0,
      );
    }
  });
});
