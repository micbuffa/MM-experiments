import { expect, it } from 'vitest';
import evidence from '../../../third_party/hamsterball-odd-gravity-evidence.json';
import {
  gravityLocalToWorld,
  gravitySteeringForce,
  gravityUpDot,
  hamsterballGravityDirection,
  isGravitySupport,
  type HamsterballGravityMode,
} from './hamsterballGravity';

const modes: readonly HamsterballGravityMode[] = ['NORMAL', 'X', 'Z'];
it('matches all three native gravity writes and keeps unit length', () => {
  for (const sample of evidence.samples) {
    const d = hamsterballGravityDirection(
      sample.type as HamsterballGravityMode,
    );
    expect([d.x, d.y, d.z]).toEqual(sample.gravityDirection);
    expect(Math.hypot(d.x, d.y, d.z)).toBe(1);
    expect(gravityUpDot(sample.type as HamsterballGravityMode, d)).toBe(-1);
  }
});
it('rotates the same local command into each native plane without changing its magnitude', () => {
  const out = { x: 0, y: 0, z: 0 };
  const expected = [
    { x: 2, y: 3, z: 5 },
    { x: 3, y: -2, z: 5 },
    { x: 2, y: 5, z: -3 },
  ];
  for (const [i, mode] of modes.entries()) {
    gravityLocalToWorld(out, mode, 2, 3, 5);
    expect(out).toEqual(expected[i]);
    expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(Math.sqrt(38));
  }
});
it('recognizes floors on X/Z as support and rejects ceilings, tangent normals and missing normals', () => {
  const center = { x: 4, y: 5, z: 6 };
  for (const mode of modes) {
    const down = hamsterballGravityDirection(mode);
    const below = {
      x: center.x + down.x,
      y: center.y + down.y,
      z: center.z + down.z,
    };
    const above = {
      x: center.x - down.x,
      y: center.y - down.y,
      z: center.z - down.z,
    };
    const normal = { x: -down.x, y: -down.y, z: -down.z };
    expect(isGravitySupport(mode, center, 0.5, normal, below)).toBe(true);
    expect(isGravitySupport(mode, center, 0.5, down, below)).toBe(true);
    expect(isGravitySupport(mode, center, 0.5, normal, undefined)).toBe(true);
    expect(isGravitySupport(mode, center, 0.5, normal, above)).toBe(false);
    expect(isGravitySupport(mode, center, 0.5, undefined, below)).toBe(false);
    const tangent = { x: 0, y: 0, z: 0 };
    gravityLocalToWorld(tangent, mode, 1, 0, 0);
    expect(isGravitySupport(mode, center, 0.5, tangent, below)).toBe(false);
    expect(isGravitySupport(mode, center, 0.5, normal, center)).toBe(false);
  }
});
it('projects steering onto slopes in all frames and preserves air control and zero input', () => {
  const out = { x: 0, y: 0, z: 0 },
    scratch = { ...out },
    normal = { ...out };
  for (const mode of modes) {
    gravityLocalToWorld(normal, mode, 0, Math.cos(0.3), Math.sin(0.3));
    gravitySteeringForce(out, scratch, mode, 0, 0.4, normal, 0);
    expect(out.x * normal.x + out.y * normal.y + out.z * normal.z).toBeCloseTo(
      0,
    );
    expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(7.4 * Math.cos(0.3));
    for (const [n, speed] of [
      [undefined, 0],
      [normal, 30],
    ] as const) {
      gravitySteeringForce(out, scratch, mode, 0.2, -0.4, n, speed);
      expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(
        18.5 * Math.hypot(0.2, 0.4),
      );
      expect(gravityUpDot(mode, out)).toBeCloseTo(0);
    }
    gravitySteeringForce(out, scratch, mode, 0, 0, normal, 0);
    expect(Math.hypot(out.x, out.y, out.z)).toBe(0);
  }
});

it('matches the executed native Z/X rotation matrices at the axis endpoints', () => {
  const out = { x: 0, y: 0, z: 0 };
  for (const sample of evidence.frames) {
    gravityLocalToWorld(
      out,
      sample.mode as HamsterballGravityMode,
      sample.local[0]!,
      sample.local[1]!,
      sample.local[2]!,
    );
    for (const [i, value] of [out.x, out.y, out.z].entries())
      expect(value).toBeCloseTo(sample.world[i]!, 5);
  }
});
