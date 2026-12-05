import type * as ParserModule from '../../src/remaster/hamsterball/parseMeshWorld';
import type * as VectorModule from '@babylonjs/core/Maths/math.vector';
import { expect, test } from '@playwright/test';
import type * as EngineModule from '@babylonjs/core/Engines/engine';
import type * as SceneModule from '../../src/remaster/hamsterball/createHamsterballScene';
import type * as PhysicsModule from '../../src/remaster/hamsterball/createHamsterballPhysics';
import type * as GravityModule from '../../src/remaster/hamsterball/hamsterballGravity';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';

for (const hz of [30, 60, 120])
  test(`Odd gravity frames support independent players, steering, axis changes and reset at ${hz}Hz`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/odd-gravity-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas width="960" height="720"></canvas>',
      }),
    );
    await page.goto('/odd-gravity-test');
    const result = await page.evaluate(async (hz) => {
      const { Engine } = (await import(
        '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
      )) as typeof EngineModule;
      const { createHamsterballScene } = (await import(
        '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
      )) as typeof SceneModule;
      const { createHamsterballPhysics } = (await import(
        '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
      )) as typeof PhysicsModule;
      const { gravityLocalToWorld } = (await import(
        '/src/remaster/hamsterball/hamsterballGravity.ts'.toString()
      )) as typeof GravityModule;
      const modes = ['NORMAL', 'X', 'Z'] as const;
      const radius = 0.675;
      function point(
        mode: (typeof modes)[number],
        x: number,
        y: number,
        z: number,
      ) {
        const p = { x: 0, y: 0, z: 0 };
        gravityLocalToWorld(p, mode, x, y, z);
        p.x += modes.indexOf(mode) * 40;
        return p;
      }
      function foot(mode: (typeof modes)[number], y = 0.75) {
        const p = point(mode, 0, y, 0);
        p.y -= radius;
        return p;
      }
      const positions: number[] = [],
        indices: number[] = [];
      for (const mode of modes) {
        const first = positions.length / 3;
        for (const [x, z] of [
          [-15, -15],
          [15, -15],
          [15, 15],
          [-15, 15],
        ]) {
          const p = point(mode, x!, 0, z!);
          positions.push(p.x, p.y, p.z);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
      const world: ParsedMeshWorld = {
        positions: new Float32Array(positions),
        normals: new Float32Array(positions.length),
        uvs: new Float32Array((positions.length / 3) * 2),
        batches: [
          {
            name: '',
            kind: 'solid',
            noShadow: false,
            noCollide: false,
            indices,
            material: {
              diffuse: { r: 0.5, g: 0.7, b: 1, a: 1 },
              ambient: { r: 0, g: 0, b: 0, a: 1 },
              emissive: { r: 0, g: 0, b: 0, a: 1 },
              specular: { r: 0, g: 0, b: 0, a: 1 },
              power: 0,
              flags: 0,
              textures: [],
            },
          },
        ],
        markers: [
          {
            name: 'SHRINKCENTER',
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            materials: [],
          },
        ],
        splines: [],
        lights: [],
        spawn1P: foot('NORMAL'),
        spawn2P: [foot('NORMAL'), foot('X')],
        safeSpots: [],
        flags: [],
        badBalls: [],
        mousetraps: [],
        goalBounds: null,
        limitMinY: -200,
        courseBounds: {
          minX: -20,
          maxX: 100,
          minY: -30,
          maxY: 30,
          minZ: -30,
          maxZ: 30,
        },
        noDizzyBounds: [],
        popoutBounds: [],
      };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(engine, world, '/', []);
      const physics = await createHamsterballPhysics(view.scene, world, true);
      physics.teleportMarble(0, foot('NORMAL'));
      physics.teleportMarble(1, foot('X'));
      physics.setHamsterballGravityMode!(1, 'X');
      physics.setHamsterballGravityMode!(1, 'X'); // Repeated contact is idempotent.
      physics.setMarbleKinematic(0, false);
      physics.setMarbleKinematic(1, false);
      const tick = (seconds: number, x = 0, z = 0) => {
        for (let n = 0; n < Math.round(seconds * hz); n++) {
          physics.applyPlayerForce(0, x, z);
          physics.applyPlayerForce(1, x, z);
          physics.step(1 / hz);
        }
      };
      tick(1);
      const rest = [physics.readMarble(0), physics.readMarble(1)];
      tick(0.6, 0.4, 0);
      const moved = [physics.readMarble(0), physics.readMarble(1)];
      // A mode change preserves position/velocity and invalidates old support.
      const before = physics.readMarble(1);
      physics.setHamsterballGravityMode!(1, 'Z');
      const changed = physics.readMarble(1);
      physics.teleportMarble(1, foot('Z'));
      physics.setHamsterballGravityMode!(1, 'Z');
      tick(1);
      const zRest = physics.readMarble(1);
      tick(0.6, 0, 0.4);
      const zMoved = physics.readMarble(1);
      physics.teleportMarble(1, foot('NORMAL'));
      tick(1);
      const reset = physics.readMarble(1);
      // Free fall samples away from every fixture: no global gravity leak.
      const flights = [];
      for (const mode of modes) {
        physics.teleportMarble(0, { x: 200, y: 200, z: 200 });
        physics.setHamsterballGravityMode!(0, mode);
        for (let n = 0; n < Math.round(hz * 0.2); n++) physics.step(1 / hz);
        flights.push(physics.readMarble(0));
      }
      view.scene.render();
      physics.dispose();
      view.dispose();
      engine.dispose();
      return { rest, moved, before, changed, zRest, zMoved, reset, flights };
    }, hz);
    for (const rest of result.rest) expect(rest.grounded).toBe(true);
    expect(
      result.moved[0]!.position.x - result.rest[0]!.position.x,
    ).toBeGreaterThan(0.1);
    expect(
      result.moved[1]!.position.y - result.rest[1]!.position.y,
    ).toBeLessThan(-0.1);
    expect(
      Math.abs(result.moved[0]!.position.y - result.rest[0]!.position.y),
    ).toBeLessThan(0.1);
    expect(
      Math.abs(result.moved[1]!.position.x - result.rest[1]!.position.x),
    ).toBeLessThan(0.1);
    expect(result.changed.position).toEqual(result.before.position);
    expect(result.changed.velocity).toEqual(result.before.velocity);
    expect(result.changed.grounded).toBe(false);
    expect(result.zRest.grounded).toBe(true);
    expect(result.zMoved.position.y - result.zRest.position.y).toBeGreaterThan(
      0.1,
    );
    expect(result.reset.grounded).toBe(true);
    expect(Math.abs(result.reset.position.y)).toBeLessThan(0.1);
    for (const [i, flight] of result.flights.entries()) {
      const v = flight.velocity;
      expect(flight.grounded).toBe(false);
      if (i === 0) {
        expect(v.y).toBeLessThan(-10);
        expect(Math.hypot(v.x, v.z)).toBeLessThan(0.001);
      }
      if (i === 1) {
        expect(v.x).toBeLessThan(-10);
        expect(Math.hypot(v.y, v.z)).toBeLessThan(0.001);
      }
      if (i === 2) {
        expect(v.z).toBeGreaterThan(10);
        expect(Math.hypot(v.x, v.y)).toBeLessThan(0.001);
      }
    }
    expect(errors).toEqual([]);
  });

test('Odd native terrain supports a single player on authored NORMAL/X/Z surfaces', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level6.MESHWORLD',
      )
    ).ok(),
    'Requires local Odd geometry',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/odd-native-support-test', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/odd-native-support-test');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { hamsterballGravityDirection } = (await import(
      '/src/remaster/hamsterball/hamsterballGravity.ts'.toString()
    )) as typeof GravityModule;
    const { Vector3 } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Maths_math__vector.js'.toString()
    )) as typeof VectorModule;
    const source = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level6.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const engine = new Engine(document.querySelector('canvas')!, true);
    const world = { ...source, badBalls: [], mousetraps: [], flags: [] };
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    const samples = [];
    for (const mode of ['NORMAL', 'X', 'Z'] as const) {
      const down = hamsterballGravityDirection(mode);
      const candidates = [];
      for (const batch of world.batches) {
        if (batch.noCollide || batch.name.toUpperCase().startsWith('S:WALLS'))
          continue;
        for (let n = 0; n < batch.indices.length; n += 3) {
          const p = batch.indices
            .slice(n, n + 3)
            .map(
              (i) =>
                new Vector3(
                  world.positions[i * 3]!,
                  world.positions[i * 3 + 1]!,
                  world.positions[i * 3 + 2]!,
                ),
            );
          const [a, b, c] = p as [
            InstanceType<typeof Vector3>,
            InstanceType<typeof Vector3>,
            InstanceType<typeof Vector3>,
          ];
          const u = b.subtract(a),
            v = c.subtract(a),
            normal = Vector3.Cross(v, u).normalize();
          if (
            -(normal.x * down.x + normal.y * down.y + normal.z * down.z) < 0.999
          )
            continue;
          const center = a
            .add(b)
            .add(c)
            .scale(1 / 3);
          const clearance = Math.min(
            ...[
              [a, b],
              [b, c],
              [c, a],
            ].map(
              ([q, r]) =>
                Vector3.Cross(r!.subtract(q!), center.subtract(q!)).length() /
                Vector3.Distance(q!, r!),
            ),
          );
          if (clearance > 0.9)
            candidates.push({ center, clearance, batch: batch.name });
        }
      }
      candidates.sort((a, b) => b.clearance - a.clearance);
      let landed:
        | {
            center: { x: number; y: number; z: number };
            grounded: boolean;
            distance: number;
            batch: string;
          }
        | undefined;
      for (const candidate of candidates.slice(0, 30)) {
        const p = candidate.center;
        physics.teleportMarble(0, {
          x: p.x - down.x * 0.8,
          y: p.y - down.y * 0.8 - 0.675,
          z: p.z - down.z * 0.8,
        });
        physics.setHamsterballGravityMode!(0, mode);
        physics.setMarbleKinematic(0, false);
        for (let n = 0; n < 90; n++) {
          physics.applyPlayerForce(0, 0, 0);
          physics.step(1 / 60);
        }
        const end = physics.readMarble(0),
          center = {
            x: end.position.x,
            y: end.position.y + 0.675,
            z: end.position.z,
          };
        const distance =
          (center.x - p.x) * -down.x +
          (center.y - p.y) * -down.y +
          (center.z - p.z) * -down.z;
        if (end.grounded && Math.abs(distance - 0.675) < 0.1) {
          landed = {
            center,
            grounded: end.grounded,
            distance,
            batch: candidate.batch,
          };
          break;
        }
      }
      samples.push({ mode, candidates: candidates.length, landed });
    }
    view.scene.render();
    physics.dispose();
    view.dispose();
    engine.dispose();
    return samples;
  });
  await test.info().attach('native-supports', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  });
  for (const sample of result) {
    expect(sample.candidates, sample.mode).toBeGreaterThan(0);
    expect(sample.landed, sample.mode).toBeDefined();
    expect(sample.landed!.grounded).toBe(true);
  }
  expect(errors).toEqual([]);
});
