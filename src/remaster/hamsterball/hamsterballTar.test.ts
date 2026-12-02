import { expect, it } from 'vitest';
import { createHamsterballTar } from './hamsterballTar';
const origin = { x: 0, y: 1, z: 0 },
  stopped = { x: 0, y: 0, z: 0 };
it('accumulates three patches per new contact, caps at30, and keeps stationary patches indefinitely', () => {
  const tar = createHamsterballTar(() => 0.5);
  tar.touch();
  expect(tar.patches).toHaveLength(3);
  tar.step(20, origin, stopped, true, 0.5);
  expect(tar.patches).toHaveLength(3);
  expect(tar.patches[0]!.remaining).toBe(5);
  for (let i = 0; i < 20; i++) tar.touch();
  expect(tar.patches).toHaveLength(30);
  tar.reset();
  expect(tar.patches).toHaveLength(0);
  expect(tar.marks).toHaveLength(0);
  expect(tar.rotation).toEqual({ x: 0, y: 0, z: 0, w: 1 });
});
it('rolls the shell and its patches together, re-arms above the low zone and removes after six entries', () => {
  const tar = createHamsterballTar(() => 0.5);
  tar.touch();
  const initial = { ...tar.patches[0]!.normal };
  const velocity = { x: Math.PI / 1.1, y: 0, z: 0 };
  tar.step(0.275, origin, velocity, false, 0.5);
  expect(tar.patches[0]!.normal.y).toBeCloseTo(0, 5);
  expect(tar.patches[0]!.normal.x).not.toBe(initial.x);
  expect(tar.rotation.z).not.toBe(0);
  tar.step(0.825, origin, velocity, false, 0.5);
  expect(tar.patches[0]!.normal.y).toBeCloseTo(-1);
  expect(tar.patches[0]!.remaining).toBe(4);
  tar.step(6.6, origin, velocity, false, 0.5);
  expect(tar.patches).toHaveLength(0);
  expect(tar.marks).toHaveLength(0);
});
it.each([
  [0, 250],
  [0.999, 397],
])(
  'keeps ground traces for their native lifetime, random bound %s',
  (bound, ticks) => {
    const values = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, bound, bound];
    const tar = createHamsterballTar(() => values.shift() ?? 0.5);
    tar.touch();
    tar.step(0.011, origin, { x: 0.13, y: 0, z: 0 }, true, 0.5);
    expect(tar.marks).toHaveLength(1);
    expect(tar.marks[0]!.position).toEqual(origin);
    tar.step((ticks - 1) * 0.011, origin, stopped, true, 0.5);
    expect(tar.marks).toHaveLength(1);
    tar.step(0.011, origin, stopped, true, 0.5);
    expect(tar.marks).toHaveLength(0);
    tar.clearShell();
    expect(tar.patches).toHaveLength(0);
  },
);
it('does not stamp a stationary or airborne marble, and is stable across frame partitions', () => {
  const a = createHamsterballTar(() => 0.5),
    b = createHamsterballTar(() => 0.5);
  a.touch();
  b.touch();
  const v = { x: 1, y: 0, z: 2 };
  a.step(1.1, origin, v, false, 0.5);
  for (let i = 0; i < 100; i++) b.step(0.011, origin, v, false, 0.5);
  expect(a.rotation).toEqual(b.rotation);
  expect(a.patches).toEqual(b.patches);
  expect(a.marks).toHaveLength(0);
  a.step(-1, origin, stopped, true, 0.5);
  a.reset();
  expect(a.rotation.w).toBe(1);
});
it('bounds the footprint pool and leaves old floor marks when the shell is cleared on respawn', () => {
  let calls = 0;
  const tar = createHamsterballTar(() => {
    calls++;
    return calls <= 9 ? 0.5 : (calls - 10) % 3 === 0 ? 0 : 0.999;
  });
  tar.touch();
  tar.step(3.3, origin, { x: 0.126, y: 0, z: 0 }, true, 10);
  expect(tar.marks).toHaveLength(256);
  tar.clearShell();
  expect(tar.patches).toHaveLength(0);
  expect(tar.marks).toHaveLength(256);
  tar.step(5, origin, stopped, false, 10);
  expect(tar.marks).toHaveLength(0);
});

it('rotates coating with a native cylinder override without adding ordinary velocity rolling', () => {
  const tar = createHamsterballTar(() => 0.5);
  tar.touch();
  tar.roll('x', Math.PI / 2);
  expect(tar.rotation.x).toBeCloseTo(Math.SQRT1_2);
  expect(tar.patches[0]!.normal.z).toBeCloseTo(-1);
  const rotation = { ...tar.rotation };
  tar.step(
    0.011,
    { x: 0, y: 0, z: 0 },
    { x: 4, y: 0, z: 2 },
    false,
    0.675,
    true,
  );
  expect(tar.rotation).toEqual(rotation);
  tar.roll('z', Math.PI / 2);
  expect(tar.patches[0]!.normal.z).toBeCloseTo(-1);
  expect(Math.hypot(...Object.values(tar.rotation))).toBeCloseTo(1);
});
