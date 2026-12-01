import { expect, it } from 'vitest';
import {
  nativeBridgePose,
  nativeBridgeSounds,
  resolveBridgeSupport,
} from './hamsterballBridge';
it('emits one slam and six rising gear sounds per native cycle', () => {
  expect(nativeBridgeSounds(0, 0.65 * 0.011)).toEqual([]);
  expect(nativeBridgeSounds(64 * 0.011, 65 * 0.011)).toEqual(['BridgeSlam']);
  expect(nativeBridgeSounds(65 * 0.011, 280 * 0.011)).toEqual(
    Array(6).fill('GearClank'),
  );
  expect(nativeBridgeSounds(280 * 0.011, 370 * 0.011)).toEqual(['BridgeSlam']);
  expect(nativeBridgePose(200 * 0.011).rising).toBe(true);
  expect(nativeBridgePose(300 * 0.011).rising).toBe(false);
});

it('holds a supported marble on a rising deck without vertical velocity or sideways carry', () => {
  const deck = { minX: -7.7, maxX: 0, minZ: -3, maxZ: 3, top: 0 };
  const p = { x: -5, y: 0, z: 0 },
    v = { x: 0, y: 0, z: 0 };
  const support = resolveBridgeSupport(p, v, deck, -Math.PI / 4, true, 0.011)!;
  expect(support.supported).toBe(true);
  expect(support.height).toBeCloseTo(5);
  expect(support.vx).toBeGreaterThan(0);
  expect(
    resolveBridgeSupport({ ...p, y: 8 }, v, deck, -Math.PI / 4, false, 0.011),
  ).toBeNull();
  expect(
    resolveBridgeSupport({ ...p, z: 4 }, v, deck, 0, true, 0.011),
  ).toBeNull();
  expect(
    resolveBridgeSupport({ ...p, x: 1 }, v, deck, 0, true, 0.011),
  ).toBeNull();
  expect(
    resolveBridgeSupport({ ...p, y: -2 }, v, deck, 0, false, 0.011),
  ).toBeNull();
  const blocked = resolveBridgeSupport(
    { x: -5.8, y: 0, z: 0 },
    { ...v, x: 10 },
    deck,
    -Math.PI / 4,
    false,
    0.011,
  )!;
  expect(blocked.blocked).toBe(true);
  expect(blocked.vx).toBe(-2);
  expect(
    resolveBridgeSupport({ x: -10, y: 0, z: 0 }, v, deck, 0, false, 0.011),
  ).toBeNull();
});

it('pulls toward the lower edge for either bridge orientation and preserves motion on a flat deck', () => {
  const v = { x: 0, y: 0, z: 0 };
  const positive = resolveBridgeSupport(
    { x: 2, y: 0, z: 0 },
    v,
    { minX: 0, maxX: 7.5, minZ: -2, maxZ: 2, top: 0 },
    Math.PI / 6,
    true,
    0.011,
  )!;
  const negative = resolveBridgeSupport(
    { x: -2, y: 0, z: 0 },
    v,
    { minX: -7.5, maxX: 0, minZ: -2, maxZ: 2, top: 0 },
    -Math.PI / 6,
    true,
    0.011,
  )!;
  expect(positive.vx).toBeLessThan(0);
  expect(negative.vx).toBeCloseTo(-positive.vx);
  expect(
    resolveBridgeSupport(
      { x: 2, y: 0, z: 0 },
      { ...v, x: 3 },
      { minX: 0, maxX: 7.5, minZ: -2, maxZ: 2, top: 0 },
      0,
      true,
      0.011,
    )!.vx,
  ).toBe(3);
});
