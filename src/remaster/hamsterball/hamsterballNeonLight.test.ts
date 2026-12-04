import { expect, it } from 'vitest';
import { writeNeonPlayerLightPosition } from './hamsterballNeonLight';

it('matches both executed native player-light positions and reuses the output object', () => {
  const out = { x: 0, y: 0, z: 0 };
  const positions = [
    [100.25, -44.5, 22.75],
    [-91.125, 50.5, -7.75],
  ];
  const expected = [
    [120.25, -14.5, 2.75],
    [-71.125, 80.5, -27.75],
  ];
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i]!;
    const input = { x: p[0]! * 0.025, y: p[1]! * 0.025, z: p[2]! * 0.025 };
    writeNeonPlayerLightPosition(input, out);
    expect([out.x, out.y, out.z]).toEqual(expected[i]!.map((v) => v * 0.025));
    expect(input).toEqual({
      x: p[0]! * 0.025,
      y: p[1]! * 0.025,
      z: p[2]! * 0.025,
    });
  }
});
