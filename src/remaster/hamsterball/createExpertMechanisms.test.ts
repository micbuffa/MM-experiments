import { expect, it, vi } from 'vitest';
import { createExpertMechanisms } from './createExpertMechanisms';
import {
  emptyWorldFixture,
  deathSurfaceFixture,
} from './hamsterballTestFixtures';
import type { HamsterballNativeProp } from './hamsterballLevel3';
import type { RemasterEvent } from '../engine/remasterSimulation';

function fixture(frenzied = false, includeMarkers = true) {
  const base = emptyWorldFixture();
  const names = [
    'E:CALLHAMMER',
    'E:HAMMERCHASE',
    'E:ALERTSAW1',
    'E:ACTIVATESAW1',
    'E:ALERTSAW2',
    'E:ACTIVATESAW2',
    'E:ALERTJUDGES',
    'E:SCORE7',
    'E:BELL',
  ];
  const positions: number[] = [];
  const batches = names.map((name, index) => {
    const geometry = deathSurfaceFixture('trigger', name);
    positions.push(
      ...Array.from(geometry.positions, (v, n) =>
        n % 3 === 0 ? v + index * 5 + 100 : v,
      ),
    );
    return {
      ...geometry.batches[0]!,
      indices: geometry.batches[0]!.indices.map((i) => i + index * 4),
    };
  });
  const marker = (name: string, x: number, z: number) => ({
    name,
    position: { x, y: 0, z },
    rotation: { x: 0, y: 0, z: 0 },
    materials: [],
  });
  const world = {
    ...base,
    positions: new Float32Array(positions),
    batches,
    markers: includeMarkers
      ? [
          marker('HAMMERAREA1', -10, -10),
          marker('HAMMERAREA2', 10, -10),
          marker('HAMMERAREA3', -10, 10),
          marker('HAMMERAREA4', 10, 10),
          marker('HAMMERSAFESMACK', 1, 1),
          marker('SAW1-BREAK', 20, 19),
          marker('SAW2-BREAK', 21, 20),
        ]
      : [],
  };
  const prop = (
    motion: HamsterballNativeProp['motion'],
    markerName: string,
    x: number,
    z: number,
  ): HamsterballNativeProp => ({
    world: base,
    motion,
    markerName,
    origin: { x, y: 0, z },
    yaw: 0,
  });
  const props = [
    prop('expertHammer', 'Bonk', 0, 0),
    prop('expertFanBody', 'FANSLOW', 10, 0),
    prop('expertFanBlades', 'FANSLOW', 10, 0),
    prop('expertFanBody', 'FAN(SUPER)(UP)', -10, 0),
    prop('expertFanBlades', 'FAN(SUPER)(UP)', -10, 0),
    prop('expertSaw', 'SAWBLADE1', 20, 20),
    prop('expertSaw', 'SAWBLADE2', 20, 20),
    prop('expertBridge', 'BRIDGE1(POS)', 30, 30),
    prop('expertBridge', 'BRIDGE1(NEG)', 30, 30),
    prop('expertBridge', 'BRIDGE2(NEG)', 40, 40),
    prop('expertJudge', 'JUDGE', 50, 50),
    prop('expertBell', 'BELL', 50, 60),
  ];
  const controller = createExpertMechanisms(world, props, () => 0, frenzied);
  const player = {
    id: 1 as const,
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    life: 'active',
    collisionRadius: 0.675,
  };
  const events: RemasterEvent[] = [];
  const physics = {
    setMarblePosition: vi.fn(),
    setHamsterballPropSolid: vi.fn(),
    setHamsterballPropPose: vi.fn(),
  };
  const contact = (index: number) =>
    controller.contact(player, { x: 100 + index * 5, y: 0.675, z: 0 }, events);
  controller.reset();
  return { controller, player, events, physics, contact, props, world };
}
it('dispatches native triangle events, drives common visual/collider poses and resets each mechanism', () => {
  const f = fixture();
  for (let i = 0; i < 9; i++) {
    f.contact(i);
    f.contact(i);
  }
  for (let n = 0; n < 200; n++)
    f.controller.tick([f.player], f.physics, f.events);
  expect(
    f.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'SawStartup',
    ),
  ).toHaveLength(2);
  expect(
    f.events.filter((e) => e.type === 'hamsterballSfx' && e.sound === 'SawCut'),
  ).toHaveLength(2);
  expect(
    f.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'BreakBridge',
    ),
  ).toHaveLength(2);
  expect(f.physics.setHamsterballPropPose).toHaveBeenCalled();
  expect(f.physics.setMarblePosition).toHaveBeenCalled();
  const snapshot = f.controller.snapshot();
  expect(snapshot.judges[0]).toMatchObject({ visible: true, score: 7.5 });
  expect(snapshot.poses[7]!.position.y).toBeLessThan(-1);
  expect(snapshot.poses[8]!.position.y).toBe(0);
  expect(snapshot.poses[9]!.position.y).toBeLessThan(-1);
  snapshot.poses[7]!.position.x = 999;
  expect(f.controller.snapshot().poses[7]!.position.x).toBe(30);
  f.controller.reset();
  expect(f.controller.snapshot().poses[7]!.position.y).toBe(0);
  expect(f.controller.snapshot().poses[0]!.position.y).toBe(-25);
  expect(f.controller.snapshot().judges[0]!.visible).toBe(false);
});
it('keeps distant fans asleep, preserves inactive players, and consumes saw impacts once', () => {
  const f = fixture(true);
  f.player.life = 'shattered';
  f.player.position = { x: 500, y: 500, z: 500 };
  for (let i = 0; i < 4; i++)
    f.controller.tick([f.player], f.physics, f.events);
  expect(f.physics.setMarblePosition).not.toHaveBeenCalled();
  f.player.life = 'falling';
  f.player.position = { x: 20, y: 0, z: 20 };
  f.contact(2);
  for (let i = 0; i < 250; i++)
    f.controller.tick([f.player], f.physics, f.events);
  expect(f.controller.deadly(1)).toBe(true);
  expect(f.controller.deadly(1)).toBe(false);
  expect(f.controller.deadly(2)).toBe(false);
  f.player.position = { x: 10, y: 0, z: 0 };
  f.controller.tick([f.player], f.physics, f.events);
  expect(f.physics.setMarblePosition).toHaveBeenCalled();
});
it('handles absent models/markers, noncontacts and re-entry without inventing a saw break', () => {
  const f = fixture(false, false);
  f.contact(2);
  f.contact(3);
  f.controller.contact(f.player, { x: -100, y: 0.675, z: -100 }, f.events);
  f.contact(2);
  for (let i = 0; i < 250; i++) f.controller.tick([], f.physics, f.events);
  expect(
    f.events.some((e) => e.type === 'hamsterballSfx' && e.sound === 'SawCut'),
  ).toBe(false);
  const empty = createExpertMechanisms(
    emptyWorldFixture(),
    [],
    () => 0.99,
    false,
  );
  empty.reset();
  empty.tick([], {}, []);
  empty.contact(f.player, { x: 0, y: 0, z: 0 }, []);
  expect(empty.snapshot()).toEqual({
    poses: [],
    judges: [],
    ambient: { fan: 0, saw: 0 },
  });
});
it('bounds the hammer prediction to the native area and ignores absent targets', () => {
  const f = fixture();
  f.contact(0);
  f.contact(1);
  f.player.position = { x: 2, y: 0, z: 2 };
  f.player.velocity = { x: 30, y: 0, z: 30 };
  for (let i = 0; i < 250; i++) f.controller.tick([f.player], {}, f.events);
  expect(f.controller.snapshot().poses[0]!.position.x).toBeLessThan(10);
  f.player.position = { x: 500, y: 0, z: 500 };
  for (let i = 0; i < 100; i++) f.controller.tick([f.player], {}, f.events);
  expect(f.controller.snapshot().poses[0]!.position.x).toBeLessThan(10);
});

it('the bell requests the native500-centisecond bonus once per contact entry', () => {
  const f = fixture();
  expect(f.contact(8)).toBe(true);
  expect(f.contact(8)).toBe(false);
  f.controller.contact(f.player, { x: -100, y: 0, z: 0 }, f.events);
  expect(f.contact(8)).toBe(true);
});

it('Arena disables proximity wake-up, activates one fan after500 playing ticks and retracts all at1000', () => {
  const f = fixture();
  const props = f.props.filter((p) => p.motion.startsWith('expertFan'));
  const controller = createExpertMechanisms(
    f.world,
    props,
    () => 0.5,
    false,
    true,
  );
  controller.reset();
  f.player.position = { x: 10, y: 0, z: 0 };
  for (let n = 0; n < 200; n++)
    controller.tick([f.player], f.physics, f.events, false);
  expect(controller.snapshot().arenaFanRemaining).toBe(1000);
  expect(f.physics.setMarblePosition).not.toHaveBeenCalled();
  for (let n = 0; n < 499; n++)
    controller.tick([f.player], f.physics, f.events);
  expect(
    f.events.some(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'fan-start',
    ),
  ).toBe(false);
  controller.tick([f.player], f.physics, f.events);
  expect(
    f.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'fan-start',
    ),
  ).toHaveLength(1);
  for (let n = 0; n < 500; n++)
    controller.tick([f.player], f.physics, f.events);
  expect(controller.snapshot().arenaFanRemaining).toBe(1256);
  for (let n = 0; n < 755; n++)
    controller.tick([f.player], f.physics, f.events);
  expect(controller.snapshot().poses.every((p) => p!.position.y < -12)).toBe(
    true,
  );
  controller.reset();
  expect(controller.snapshot().arenaFanRemaining).toBe(1000);
});

it('native wind changes position by source offset, preserving velocity instead of accumulating acceleration', () => {
  const f = fixture();
  f.player.position = { x: 10, y: 0, z: 0 };
  f.player.velocity = { x: 3, y: 4, z: 5 };
  f.controller.tick([f.player], f.physics, f.events);
  expect(f.player.position).toEqual({
    x: 10 - 3.25 * 0.75 * 0.025,
    y: 0,
    z: 0,
  });
  expect(f.player.velocity).toEqual({ x: 3, y: 4, z: 5 });
  expect(f.physics.setMarblePosition).toHaveBeenCalledWith(
    0,
    f.player.position,
  );
});
