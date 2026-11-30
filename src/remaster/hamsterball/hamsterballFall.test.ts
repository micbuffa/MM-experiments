import { describe, expect, it } from 'vitest';
import {
  crossesHamsterballDeathSurface,
  hamsterballAirTime,
} from './hamsterballFall';

import { deathSurfaceFixture } from './hamsterballTestFixtures';

describe('authored Hamsterball death surfaces', () => {
  it('detects a fast crossing between frames, through either triangle and on their shared edge', () => {
    for (const x of [-1, 0, 1])
      expect(
        crossesHamsterballDeathSurface(
          deathSurfaceFixture(),
          { x, y: 8, z: 0 },
          { x, y: -8, z: 0 },
        ),
      ).toBe(true);
  });
  it('does not kill outside the authored footprint or while travelling parallel', () => {
    for (const x of [-3, 3])
      expect(
        crossesHamsterballDeathSurface(
          deathSurfaceFixture(),
          { x, y: 8, z: 0 },
          { x, y: -8, z: 0 },
        ),
      ).toBe(false);
    expect(
      crossesHamsterballDeathSurface(
        deathSurfaceFixture(),
        { x: 0, y: 1, z: 0 },
        { x: 1, y: 1, z: 0 },
      ),
    ).toBe(false);
    expect(
      crossesHamsterballDeathSurface(
        deathSurfaceFixture(),
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 0.1, z: 0 },
      ),
    ).toBe(false);
  });
  it('honours BREAK but not an ordinary mesh, pipe or NODIZZY trigger', () => {
    const a = { x: 0, y: 1, z: 0 },
      b = { x: 0, y: -1, z: 0 };
    expect(
      crossesHamsterballDeathSurface(
        deathSurfaceFixture('trigger', 'E:BREAK'),
        a,
        b,
        0,
        'break',
      ),
    ).toBe(true);
    for (const kind of ['solid', 'nodizzy', 'trigger'] as const)
      expect(
        crossesHamsterballDeathSurface(
          deathSurfaceFixture(kind, 'other'),
          a,
          b,
        ),
      ).toBe(false);
    const fixture = deathSurfaceFixture();
    expect(
      crossesHamsterballDeathSurface(
        { ...fixture, positions: new Float32Array(12) },
        a,
        b,
      ),
    ).toBe(false);
  });
});

it('ignores a LIMIT crossed upwards during an allowed ascent', () => {
  expect(
    crossesHamsterballDeathSurface(
      deathSurfaceFixture(),
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 1, z: 0 },
    ),
  ).toBe(false);
});

it('counts native solver time in float32 and resets on any solid contact', () => {
  const hundred = hamsterballAirTime(0, false, 100);
  expect(hundred).toBeCloseTo(0.9999993443489075, 10);
  expect(hundred).toBeLessThan(1);
  expect(hamsterballAirTime(hundred, false, 1)).toBeGreaterThan(1);
  expect(hamsterballAirTime(hundred, true, 100)).toBe(0);
});
