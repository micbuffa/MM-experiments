import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { createHamsterballCameras } from './createHamsterballCameras';
import { emptyWorldFixture } from './hamsterballTestFixtures';
import type { RemasterPlayerState } from '../engine/remasterSimulation';

function player(id: 1 | 2, x: number): RemasterPlayerState {
  const position = { x, y: 1, z: 0 };
  return {
    id,
    position,
    velocity: { x: 0, y: 0, z: 0 },
    life: 'active',
    grounded: true,
    surface: 'stone',
    score: 0,
    remainingTime: 40,
    stateTimer: 0,
    catchUpTimer: 0,
    timeBonusTimer: 0,
    dizzyTimer: 0,
    scoreAward: undefined,
    lastSafe: position,
    maxProgress: 0,
    pipeHidden: false,
    wormSwallowed: false,
    suctionVacuumIndex: undefined,
  };
}
it('renders independent left/right race cameras and restores full-screen solo without leaking cameras', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const view = createHamsterballCameras(scene, engine, emptyWorldFixture());
  const first = player(1, 0),
    second = player(2, 200);
  view.sync(
    { phase: 'opening', openingProgress: 1, players: [first, second] },
    1 / 60,
  );
  view.sync(
    { phase: 'playing', openingProgress: 1, players: [first, second] },
    1 / 60,
  );
  expect(scene.activeCameras).toHaveLength(2);
  expect(view.first.viewport.width).toBe(0.5);
  expect(view.second.viewport.x).toBe(0.5);
  expect(view.second.position.x - view.first.position.x).toBeCloseTo(200);
  const before = view.first.position.clone();
  view.sync(
    { phase: 'playing', openingProgress: 1, players: [first, player(2, -200)] },
    1,
  );
  expect(view.first.position.equals(before)).toBe(true);
  expect(view.second.position.x).toBeLessThan(-170);
  view.setFov(40);
  expect(view.first.fov).toBe(view.second.fov);
  view.sync({ phase: 'playing', openingProgress: 1, players: [first] }, 1 / 60);
  expect(scene.activeCameras).toHaveLength(1);
  expect(view.first.viewport.width).toBe(1);
  expect(scene.cameras).toHaveLength(2);
  scene.dispose();
  expect(scene.cameras).toHaveLength(0);
  engine.dispose();
});

it('keeps arenas on their shared fixed camera', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  const view = createHamsterballCameras(scene, engine, {
    ...emptyWorldFixture(),
    arena: true,
  });
  view.sync(
    {
      phase: 'playing',
      openingProgress: 1,
      players: [player(1, 0), player(2, 200)],
    },
    1,
  );
  expect(scene.activeCameras).toHaveLength(1);
  expect(view.first.viewport.width).toBe(1);
  expect(view.first.position.asArray()).toEqual([0, 22, -20]);
  scene.dispose();
  engine.dispose();
});

it('holds only the swallowed player camera, then releases it on respawn', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  const world = emptyWorldFixture();
  const view = createHamsterballCameras(scene, engine, {
    ...world,
    batches: world.batches.map((b) => ({
      ...b,
      name: 'E:BITE',
      kind: 'trigger',
    })),
    markers: [
      {
        name: 'CHOMPER',
        position: { x: 0, y: -1, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      },
    ],
  });
  const first = player(1, 200),
    second = player(2, 0);
  const sync = (p: RemasterPlayerState) =>
    view.sync({ phase: 'playing', openingProgress: 1, players: [first, p] }, 1);
  sync(second);
  const before = view.first.position.clone(),
    height = view.second.position.y;
  sync({ ...second, life: 'falling', position: { x: 0, y: -1, z: 0 } });
  sync({ ...second, life: 'falling', position: { x: 0, y: -50, z: 0 } });
  expect(view.first.position.equals(before)).toBe(true);
  expect(view.second.position.y).toBeGreaterThan(height - 3);
  sync({ ...second, life: 'respawning', position: { x: 0, y: 20, z: 0 } });
  expect(view.second.position.y).toBeGreaterThan(30);
  scene.dispose();
  engine.dispose();
});
