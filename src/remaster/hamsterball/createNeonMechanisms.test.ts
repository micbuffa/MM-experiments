import { expect, it } from 'vitest';
import { createNeonMechanisms } from './createNeonMechanisms';
import {
  emptyWorldFixture,
  deathSurfaceFixture,
} from './hamsterballTestFixtures';
import type { HamsterballNativeProp } from './hamsterballLevel3';
import type { RemasterEvent } from '../engine/remasterSimulation';

function fixture() {
  const original = emptyWorldFixture();
  const positions: number[] = [];
  const batches = ['E:LIGHTSOFF<test>', 'E:LIGHTSON<test>', 'E:ZOOP<test>'].map(
    (name, i) => {
      const mesh = deathSurfaceFixture('trigger', name);
      positions.push(
        ...Array.from(mesh.positions, (v, n) =>
          n % 3 === 2 ? v + (i + 1) * 5 : v,
        ),
      );
      return {
        ...mesh.batches[0]!,
        indices: mesh.batches[0]!.indices.map((n) => n + i * 4),
      };
    },
  );
  const world = {
    ...original,
    positions: new Float32Array(positions),
    batches,
  };
  const model = {
    ...original,
    batches: original.batches.map((b) => ({ ...b, noCollide: false })),
  };
  const props: HamsterballNativeProp[] = [
    { world: model, origin: { x: 0, y: 0, z: 0 }, motion: 'neonPlatform' },
    { world: model, origin: { x: 10, y: 0, z: 0 }, motion: 'neonFloor' },
    {
      world: model,
      origin: { x: 10, y: 0, z: 10 },
      motion: 'neonFloor',
      neonDormant: true,
    },
  ];
  const heights = new Map<number, number>(),
    solid = new Map<number, boolean>();
  const moved: number[] = [];
  const physics = {
    setMarblePosition: (i: 0 | 1) => {
      moved.push(i);
    },
    setHamsterballPropHeight: (i: number, y: number) => {
      heights.set(i, y);
    },
    setHamsterballPropSolid: (i: number, v: boolean) => {
      solid.set(i, v);
    },
  };
  const players = [
    {
      id: 1 as const,
      position: { x: 0, y: 0, z: 0 },
      collisionRadius: 0.675,
      life: 'active',
    },
    {
      id: 2 as const,
      position: { x: 0.6, y: 0, z: 0 },
      collisionRadius: 0.675,
      life: 'falling',
    },
  ];
  const events: RemasterEvent[] = [];
  const controller = createNeonMechanisms(world, props, () => 0);
  controller.reset();
  return { controller, physics, players, events, heights, solid, moved };
}
it('activates a real triangle platform contact, carries only the native strict column and resets cleanly', () => {
  const f = fixture();
  f.controller.contact(f.players[0]!, { x: 0, y: 0.675, z: 0 }, f.events);
  f.controller.contact(f.players[0]!, { x: 0, y: 0.675, z: 0 }, f.events);
  expect(
    f.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'NeonRide',
    ),
  ).toHaveLength(1);
  f.controller.tick(f.players, f.physics, f.events);
  expect(f.players[0]!.position.y).toBe(-0.1);
  expect(f.players[1]!.position.y).toBe(0);
  expect(f.moved).toEqual([0]);
  const heights: number[] = [];
  f.controller.heights(heights);
  expect(heights[0]).toBe(-0.1);
  for (let n = 0; n < 124; n++)
    f.controller.tick(f.players, f.physics, f.events);
  expect(f.heights.get(0)).toBe(0);
  f.controller.reset();
  f.controller.heights(heights);
  expect(heights[0]).toBe(0);
  const copy = f.controller.snapshot();
  copy.visible[0] = false;
  expect(f.controller.snapshot().visible[0]).toBe(true);
});
it('switches per-player lights on real source trigger triangles and controls the dormant bridge independently', () => {
  const f = fixture();
  expect(f.controller.snapshot().visible[2]).toBe(false);
  f.controller.contact(f.players[0]!, { x: 0, y: 0.675, z: 5 }, f.events);
  expect(f.controller.snapshot().lights).toEqual([false, true]);
  f.controller.tick(f.players, f.physics, f.events);
  expect(f.solid.get(2)).toBe(true);
  for (let n = 0; n < 76; n++)
    f.controller.tick(f.players, f.physics, f.events);
  expect(f.solid.get(1)).toBe(false);
  f.controller.contact(f.players[0]!, { x: 0, y: 0.675, z: 10 }, f.events);
  expect(f.controller.snapshot().lights).toEqual([true, true]);
  expect(f.controller.snapshot().visible[2]).toBe(false);
  f.controller.contact(f.players[1]!, { x: 0, y: 0.675, z: 15 }, f.events);
  expect(
    f.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'Zoopdown',
    ),
  ).toHaveLength(1);
  f.controller.reset();
  expect(f.controller.snapshot().lights).toEqual([true, true]);
});
it('does not carry shattered players and ignores contacts outside the source triangles', () => {
  const f = fixture();
  f.players[0]!.life = 'shattered';
  f.controller.contact(f.players[1]!, { x: 0, y: 0.675, z: 0 }, f.events);
  f.controller.tick(f.players, f.physics, f.events);
  expect(f.moved).toEqual([]);
  f.controller.contact(f.players[0]!, { x: 20, y: 0.675, z: 5 }, f.events);
  expect(f.controller.snapshot().lights).toEqual([true, true]);
});

it('attenuates distant floor sounds with the existing native positional mix', () => {
  const near = fixture();
  near.controller.tick(near.players, near.physics, near.events);
  expect(
    near.events.some(
      (e) =>
        e.type === 'hamsterballSfx' && e.sound === 'NeonFlicker' && e.gain > 0,
    ),
  ).toBe(true);
  const far = fixture();
  for (const p of far.players) p.position = { x: 1000, y: 0, z: 1000 };
  far.controller.tick(far.players, far.physics, far.events);
  expect(
    far.events
      .filter((e) => e.type === 'hamsterballSfx' && e.sound === 'NeonFlicker')
      .every((e) => e.type === 'hamsterballSfx' && e.gain === 0),
  ).toBe(true);
});

it('bumps only while the native Arena ring is solid and writes the converted velocity to physics', () => {
  const base = emptyWorldFixture();
  const model = {
    ...base,
    batches: base.batches.map((b) => ({
      ...b,
      noCollide: false,
      name: 'N:BUMP',
    })),
  };
  const controller = createNeonMechanisms(
    base,
    [{ world: model, origin: { x: 0, y: 0, z: 0 }, motion: 'neonFloor' }],
    () => 0.03,
    true,
  );
  const player = {
    id: 1 as const,
    position: { x: 0, y: 0, z: 0 },
    collisionRadius: 0.675,
    life: 'active',
    velocity: { x: 0.25, y: 8, z: 0 },
  };
  let written = 0;
  const physics = {
    setMarblePosition() {},
    setMarbleVelocity() {
      written++;
    },
  };
  const events: RemasterEvent[] = [];
  controller.reset();
  controller.contact(player, { x: 0, y: 0.675, z: 0 }, events, physics);
  expect(player.velocity.x).toBeCloseTo((5 * 0.025) / 0.011);
  expect(player.velocity.y).toBe(0);
  expect(written).toBe(1);
  for (let n = 0; n < 78; n++) controller.tick([player], physics, events);
  const before = { ...player.velocity };
  controller.contact(player, { x: 0, y: 0.675, z: 0 }, events, physics);
  expect(player.velocity).toEqual(before);
  expect(written).toBe(1);
  controller.reset();
  controller.contact(
    {
      id: player.id,
      position: player.position,
      collisionRadius: player.collisionRadius,
      life: player.life,
    },
    { x: 0, y: 0.675, z: 0 },
    events,
    physics,
  );
  expect(written).toBe(1);
});
