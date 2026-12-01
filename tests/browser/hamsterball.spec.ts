import type * as TarModule from '../../src/remaster/hamsterball/hamsterballTar';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type * as CameraModule from '../../src/remaster/hamsterball/hamsterballCamera.ts';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type * as NativeMeshModule from '../../src/remaster/hamsterball/parseNativeMesh.ts';
import type * as CatalogModule from '../../src/remaster/hamsterball/hamsterballCatalog.ts';
import type * as SimulationModule from '../../src/remaster/hamsterball/createHamsterballSimulation.ts';
import type * as PhysicsModule from '../../src/remaster/hamsterball/createHamsterballPhysics.ts';
import type * as SceneModule from '../../src/remaster/hamsterball/createHamsterballScene.ts';
import type * as ParserModule from '../../src/remaster/hamsterball/parseMeshWorld.ts';
import type * as EngineModule from '@babylonjs/core/Engines/engine';
import { expect, test } from '@playwright/test';

test('ChaChaBall level 2 menu starts the original Gerbil Groove intro and loop', async ({
  page,
}) => {
  const available = await page.request.get(
    '/__local-roms/hamsterball/Music/level2.wav',
  );
  test.skip(!available.ok(), 'Requires prepared local MO3 renders');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    const songs: Array<{
      duration: number;
      loopStart: number;
      loopEnd: number;
    }> = [];
    Object.assign(window, { hamsterballTestSongs: songs });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number,
    ) {
      if (this.loop && this.buffer && this.buffer.duration > 20)
        songs.push({
          duration: this.buffer.duration,
          loopStart: this.loopStart,
          loopEnd: this.loopEnd,
        });
      if (duration === undefined) start.call(this, when, offset);
      else start.call(this, when, offset, duration);
    };
  });
  await page.goto('/remaster.html');
  await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
  const trap = page.waitForResponse(
    (response) =>
      response.url().endsWith('/Levels/MouseTrap.MESHWORLD') && response.ok(),
  );
  const snap = page.waitForResponse(
    (response) => response.url().endsWith('/Sounds/Snap.ogg') && response.ok(),
  );
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Intermediate Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await Promise.all([trap, snap]);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { hamsterballTestSongs: unknown[] })
            .hamsterballTestSongs.length,
      ),
    )
    .toBe(1);
  const songs = await page.evaluate(
    () =>
      (
        window as unknown as {
          hamsterballTestSongs: Array<{
            duration: number;
            loopStart: number;
            loopEnd: number;
          }>;
        }
      ).hamsterballTestSongs,
  );
  expect(songs[0]!.duration).toBeCloseTo(53.312, 3);
  expect(songs[0]!.loopStart).toBeCloseTo(13.32244898, 6);
  expect(songs[0]!.loopEnd).toBeCloseTo(53.312, 3);
  await expect(page.locator('#btn-camera')).toHaveText('Camera: ChaChaBall');
  await expect(page.locator('#btn-camera')).toBeDisabled();
  await expect(page.locator('#btn-mobile-camera')).toHaveText('ChaChaBall');
  await expect(page.locator('#btn-mobile-camera')).toBeDisabled();
  await page.keyboard.press('c');
  await expect(page.locator('#btn-camera')).toHaveText('Camera: ChaChaBall');
  await expect(page.locator('#hud-status')).toHaveText('MEET CHACHA', {
    timeout: 15000,
  });
  await page.waitForTimeout(1400);
  await page.keyboard.press('s');
  await page.screenshot({ path: '/tmp/chachaball-introduction.png' });
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).not.toHaveText('MEET CHACHA');
  await page.locator('#btn-attract').click();
  await expect(page.locator('#btn-camera')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('local original music decodes, original traps fly and land, and BADBALL uses Havok', async ({
  page,
}) => {
  const available = await page.request.get(
    '/__local-roms/hamsterball/Levels/Level2.MESHWORLD',
  );
  test.skip(
    !available.ok(),
    'Requires Michel’s local Hamsterball installation',
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/hamsterball-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas id="test" width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-regression');
  const result = await page.evaluate(async () => {
    // Vite transforms test-only source imports; nothing is exposed by the application.
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const load = async (name: string) =>
      parseMeshWorld(
        new Uint8Array(
          await (
            await fetch(`/__local-roms/hamsterball/Levels/${name}.MESHWORLD`)
          ).arrayBuffer(),
        ),
      );
    const [source, trapMesh] = await Promise.all([
      load('Level2'),
      load('MouseTrap'),
    ]);
    const world = { ...source, mousetrapMesh: trapMesh };
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    let sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(2)!,
      physics,
      false,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const dt = 1 / 60;
    const home = world.badBalls[0]!.home;
    const enemyStart = physics.readBadBall(0);
    physics.teleportMarble(0, { x: home.x + 4, y: home.y, z: home.z });
    for (let frame = 0; frame < 20; frame++) sim.step(dt, []);
    const enemyChased = physics.readBadBall(0).x > enemyStart.x + 0.2;
    const marker = world.mousetraps[0]!;
    // Start a fresh scenario at the trap: test teleports must not sweep through
    // real death surfaces between two unrelated sections of the course.
    sim = createHamsterballSimulation(
      { ...world, spawn1P: { x: marker.x, y: marker.y - 0.05, z: marker.z } },
      getHamsterballCourse(2)!,
      physics,
      false,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    let snap = sim.step(dt, []);
    const fired = snap.events.some((event) => event.type === 'catapult');
    snap = sim.step(dt, []);
    view.sync(snap, dt);
    const root = view.scene.getTransformNodeByName('hb-mousetrap-0')!;
    const raised = root.position.y - marker.y;
    const pitch = root.rotation.x;
    for (let i = 0; i < 40; i++) snap = sim.step(dt, []);
    view.sync(snap, dt);
    const landed = Math.abs(root.position.y - marker.y) < 0.001;
    const enemy = physics.readBadBall(0);
    const enemyHasBody =
      !!view.scene.getMeshByName('hb-phys-badball-0')?.physicsBody;
    const context = new AudioContext();
    const durations: number[] = [];
    for (const level of [1, 2]) {
      const response = await fetch(
        `/__local-roms/hamsterball/Music/level${level}.wav`,
      );
      durations.push(
        (await context.decodeAudioData(await response.arrayBuffer())).duration,
      );
    }
    await context.close();
    view.scene.render();
    const trapMeshes = view.scene.meshes.filter((mesh) =>
      mesh.name.startsWith('hb-trap-'),
    ).length;
    const camera = view.scene.activeCamera;
    if (camera) {
      camera.position.set(marker.x + 9, marker.y + 12, marker.z - 10);
      const target = camera.position.clone();
      target.set(marker.x, marker.y, marker.z);
      if ('setTarget' in camera && typeof camera.setTarget === 'function')
        camera.setTarget(target);
    }
    await view.scene.whenReadyAsync();
    view.scene.render();
    Object.assign(window, {
      renderHamsterballShatter: () => {
        view.sync(
          {
            ...snap,
            players: snap.players.map((player) => ({
              ...player,
              life: 'shattered' as const,
              stateTimer: 0.7,
              position: marker,
            })),
          },
          dt,
        );
        if (camera) {
          camera.position.set(marker.x + 9, marker.y + 12, marker.z - 10);
          if ('setTarget' in camera && typeof camera.setTarget === 'function')
            camera.setTarget(
              camera.position.clone().set(marker.x, marker.y, marker.z),
            );
        }
        view.scene.render();
        return {
          fragments: view.scene.meshes.filter(
            (mesh) =>
              mesh.name.startsWith('hb-shatter-1-fragment') && mesh.isEnabled(),
          ).length,
          boyVisible: view.scene
            .getTransformNodeByName('chachaball-1')!
            .isEnabled(),
        };
      },
      disposeHamsterballTest: () => {
        physics.dispose();
        view.dispose();
        engine.dispose();
      },
    });
    return {
      deathSurfaceHeights: [
        ...new Set(
          world.batches
            .filter((b) => b.kind === 'limit')
            .flatMap((b) => b.indices.map((i) => world.positions[i * 3 + 1]!))
            .map((y) => Math.round(y * 100) / 100),
        ),
      ],
      fired,
      enemyChased,
      raised,
      pitch,
      landed,
      enemyHasBody,
      enemy,
      trapMeshes,
      durations,
    };
  });
  expect(result.deathSurfaceHeights.length).toBeGreaterThan(1);
  expect(result.fired).toBe(true);
  expect(result.raised).toBeGreaterThan(1);
  expect(result.pitch).toBeGreaterThan(0);
  expect(result.landed).toBe(true);
  expect(result.enemyHasBody).toBe(true);
  expect(result.enemyChased).toBe(true);
  expect(result.trapMeshes).toBeGreaterThanOrEqual(9);
  expect(result.durations[0]).toBeCloseTo(23.52, 1);
  expect(result.durations[1]).toBeCloseTo(53.312, 1);
  await page.screenshot({ path: '/tmp/hamsterball-original-traps.png' });
  const broken = await page.evaluate(() =>
    (
      window as unknown as {
        renderHamsterballShatter(): { fragments: number; boyVisible: boolean };
      }
    ).renderHamsterballShatter(),
  );
  expect(broken).toEqual({ fragments: 8, boyVisible: false });
  await page.screenshot({ path: '/tmp/chachaball-break.png' });
  await page.evaluate(() =>
    (
      window as unknown as { disposeHamsterballTest(): void }
    ).disposeHamsterballTest(),
  );
  const raw = await page.request.get('/Hamsterball/Hamsterball.exe');
  expect(raw.status()).toBe(403);
  expect(errors).toEqual([]);
});

test('ChaChaBall level 1 introduction fits the boy in a portrait viewport', async ({
  page,
}) => {
  const available = await page.request.get(
    '/__local-roms/hamsterball/Levels/Level1.MESHWORLD',
  );
  test.skip(!available.ok(), 'Requires local Hamsterball installation');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto('/remaster.html');
  await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Beginner Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-status')).toHaveText('MEET CHACHA', {
    timeout: 15000,
  });
  await page.waitForTimeout(1400);
  await page.keyboard.press('s');
  await page.screenshot({ path: '/tmp/chachaball-introduction-portrait.png' });
  await expect(page.locator('#btn-mobile-camera')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('Dizzy Race loads native mechanisms and music in the real menu', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get('/__local-roms/hamsterball/Music/level3.wav')
    ).ok(),
    'Requires local Hamsterball assets',
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    const songs: number[][] = [];
    Object.assign(window, { dizzySongs: songs });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number,
    ) {
      if (this.loop && this.buffer && this.buffer.duration > 20)
        songs.push([this.buffer.duration, this.loopStart, this.loopEnd]);
      if (duration === undefined) start.call(this, when, offset);
      else start.call(this, when, offset, duration);
    };
  });
  const files = [
    'Level3-Tipper',
    'Level3-WaterWheel',
    'Level3-Swirl',
    'Level3-Gluebie',
    'Secret',
    'Secret-Unlock',
    'PopupSign',
  ];
  const responses = files.map((name) =>
    page.waitForResponse(
      (r) => r.url().endsWith(`/Levels/${name}.MESHWORLD`) && r.ok(),
    ),
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await expect(
    page.locator('.hb-course-row').filter({ hasText: 'Dizzy Race' }),
  ).toBeVisible();
  await page.locator('#btn-hamsterball-close').click();
  await expect(page.locator('#level-select option[value="hb-3"]')).toHaveText(
    'CB 4 · Dizzy Race',
  );
  await page.locator('#level-select').selectOption('hb-3');
  await Promise.all(responses);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { dizzySongs: number[][] }).dizzySongs.length,
      ),
    )
    .toBe(1);
  const song = await page.evaluate(
    () => (window as unknown as { dizzySongs: number[][] }).dizzySongs[0]!,
  );
  expect(song[0]).toBeCloseTo(56.015625, 4);
  expect(song[1]).toBe(0);
  expect(song[2]).toBeCloseTo(56.015625, 4);
  await page.keyboard.press('Space');
  await page.keyboard.press('t');
  await page.waitForTimeout(1800);
  await expect(page.locator('#btn-camera')).toHaveText('Camera: ChaChaBall');
  await expect(page.locator('#level-select')).toHaveValue('hb-3');
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  await page.screenshot({ path: '/tmp/chachaball-level3-start.png' });
  expect(errors).toEqual([]);
});

test('Dizzy Race native models animate with real Havok contacts and clean disposal', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/hamsterball-level3-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1100" height="800"></canvas>',
    }),
  );
  await page.goto('/hamsterball-level3-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld, mergeSubMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const load = async (name: string) =>
      parseMeshWorld(
        new Uint8Array(
          await (
            await fetch(`/__local-roms/hamsterball/Levels/${name}`)
          ).arrayBuffer(),
        ),
      );
    let world = {
      ...(await load('Level3.MESHWORLD')),
      gluebieMesh: await load('Level3-Gluebie.MESHWORLD'),
    };
    const course = getHamsterballCourse(3)!;
    const props: PhysicsModule.HamsterballMovingProp[] = [];
    for (const ref of course.subMeshes!) {
      const source = await load(ref.meshWorldFile);
      for (const marker of world.markers.filter(
        (m) => m.name.trim().toUpperCase() === ref.markerName.toUpperCase(),
      )) {
        if (ref.motion === 'waterwheel')
          world = {
            ...mergeSubMeshWorld(
              world,
              {
                ...source,
                batches: source.batches.filter((b) =>
                  b.name.startsWith('S:AXLE'),
                ),
              },
              marker.position,
            ),
            gluebieMesh: world.gluebieMesh,
          };
        props.push({
          world:
            ref.motion === 'waterwheel'
              ? {
                  ...source,
                  batches: source.batches.filter(
                    (b) => !b.name.startsWith('S:AXLE'),
                  ),
                }
              : source,
          origin: marker.position,
          motion: ref.motion!,
          yaw: (-marker.rotation.y * Math.PI) / 180,
        });
      }
    }
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
      props,
    );
    const physics = await createHamsterballPhysics(
      view.scene,
      world,
      false,
      props,
    );
    const sim = createHamsterballSimulation(
      world,
      course,
      physics,
      false,
      [0, 0],
      () => 0.52,
      props,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    let snap = sim.step(1 / 60, []);
    let contact = false;
    for (let frame = 0; frame < 120; frame++) {
      snap = sim.step(1 / 60, []);
      contact ||= physics.readMarble(0).hasContact === true;
    }
    view.sync(snap, 1 / 60);
    const tipperIndex = props.findIndex((p) => p.motion === 'tipper');
    const wheelIndex = props.findIndex((p) => p.motion === 'waterwheel');
    const wheel = view.scene.getTransformNodeByName(`hb-prop-${wheelIndex}`)!;
    const tipper = view.scene.getTransformNodeByName(`hb-prop-${tipperIndex}`)!;
    const camera = view.scene.activeCamera!;
    const focus = props[tipperIndex]!.origin;
    camera.position.set(focus.x + 20, focus.y + 24, focus.z - 26);
    if ('setTarget' in camera && typeof camera.setTarget === 'function')
      camera.setTarget(
        camera.position.clone().set(focus.x + 9, focus.y, focus.z - 6),
      );
    await view.scene.whenReadyAsync();
    view.scene.render();
    Object.assign(window, {
      disposeDizzy: () => {
        physics.dispose();
        view.dispose();
        engine.dispose();
      },
    });
    return {
      contact,
      life: snap.players[0]!.life,
      props: props.length,
      tipperAngle: tipper.rotation.z,
      wheelAngle: wheel.rotation.x,
      actors: snap.hamsterballActors?.filter((a) => a.kind === 'gluebie')
        .length,
      meshes: view.scene.meshes.length,
    };
  });
  expect(result.props).toBe(8);
  expect(result.actors).toBe(14);
  expect(result.contact).toBe(true);
  expect(result.life).toBe('active');
  expect(Math.abs(result.wheelAngle)).toBeGreaterThan(1);
  expect(result.meshes).toBeGreaterThan(100);
  await page.screenshot({ path: '/tmp/chachaball-level3-tippers.png' });
  await page.evaluate(() =>
    (window as unknown as { disposeDizzy(): void }).disposeDizzy(),
  );
  expect(errors).toEqual([]);
});

test('the actual tar pool sinks the marble and returns it to a safe floor', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-tar-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-tar-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const source = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level3.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const safe = { x: 95.8, y: -94.8191909790039, z: -64 };
    const popupSignMesh = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/PopupSign.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const { parseNativeMesh } = (await import(
      '/src/remaster/hamsterball/parseNativeMesh.ts'.toString()
    )) as typeof NativeMeshModule;
    const tarBubbleMesh = parseNativeMesh(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Meshes/TarBubble.MESH')
        ).arrayBuffer(),
      ),
    );
    const tarCoatingMesh = parseNativeMesh(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Meshes/Sphere+Tar.MESH')
        ).arrayBuffer(),
      ),
    );
    const world = {
      ...source,
      tarBubbleMesh,
      tarCoatingMesh,
      popupSignMesh,
      spawn1P: safe,
      safeSpots: [safe],
    };
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(3)!,
      physics,
      false,
      [0, 0],
      () => 0.1,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    for (let i = 0; i < 20; i++) sim.step(1 / 60, []);
    physics.teleportMarble(0, { x: 102, y: -94.5, z: -64 });
    const lives: string[] = [];
    let minimum = Infinity;
    let capture = sim.snapshot;
    let bubbleCount = 0;
    for (let i = 0; i < 240; i++) {
      const snap = sim.step(1 / 60, []),
        p = snap.players[0]!;
      if (lives.at(-1) !== p.life) lives.push(p.life);
      minimum = Math.min(minimum, p.position.y);
      view.sync(snap, 1 / 60);
      if (
        p.life === 'melting' &&
        (snap.hamsterballActors?.filter((a) => a.kind === 'tarBubble').length ??
          0) > bubbleCount
      ) {
        capture = snap;
        bubbleCount = snap.hamsterballActors!.filter(
          (a) => a.kind === 'tarBubble',
        ).length;
      }
    }
    const last = sim.snapshot.players[0]!;
    const result = {
      lives,
      bubbleCount,
      minimum,
      last: { life: last.life, position: last.position },
      physical: physics.readMarble(0),
    };
    view.sync(capture, 1 / 60);
    const camera = view.scene.activeCamera!;
    camera.position.set(117, -78, -82);
    if ('setTarget' in camera && typeof camera.setTarget === 'function')
      camera.setTarget(camera.position.clone().set(102, -94, -64));
    await view.scene.whenReadyAsync();
    view.scene.render();
    Object.assign(window, {
      disposeTarTest: () => {
        physics.dispose();
        view.dispose();
        engine.dispose();
      },
    });
    return {
      ...result,
      signVisible: view.scene
        .getTransformNodeByName('hb-tar-sign-0')
        ?.isEnabled(),
    };
  });
  expect(result.bubbleCount).toBeGreaterThan(0);
  expect(result.signVisible).toBe(true);
  await page.screenshot({ path: '/tmp/chachaball-tar-sinking.png' });
  await page.evaluate(() =>
    (window as unknown as { disposeTarTest(): void }).disposeTarTest(),
  );
  expect(result.lives, JSON.stringify(result)).toContain('melting');
  expect(result.lives).toContain('respawning');
  expect(result.last.life).toBe('active');
  expect(result.last.position.x).toBeLessThan(96.88);
});

for (const fps of [30, 60, 120])
  test(`entering the native swirl at ${fps} Hz does not launch or stun the marble`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
        )
      ).ok(),
      'Requires local Hamsterball assets',
    );
    await page.route('**/hamsterball-swirl-regression', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<canvas width="960" height="720"></canvas>',
      }),
    );
    await page.goto('/hamsterball-swirl-regression');
    const result = await page.evaluate(async (fps) => {
      const { Engine } = (await import(
        '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
      )) as typeof EngineModule;
      const { parseMeshWorld } = (await import(
        '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
      )) as typeof ParserModule;
      const { createHamsterballScene } = (await import(
        '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
      )) as typeof SceneModule;
      const { createHamsterballPhysics } = (await import(
        '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
      )) as typeof PhysicsModule;
      const { createHamsterballSimulation } = (await import(
        '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
      )) as typeof SimulationModule;
      const { getHamsterballCourse } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const source = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/Levels/Level3.MESHWORLD')
          ).arrayBuffer(),
        ),
      );
      const marker = source.markers.find((m) => m.name === 'SWIRL')!;
      const safe = {
        x: marker.position.x - 6,
        y: marker.position.y,
        z: marker.position.z,
      };
      const prop = {
        motion: 'swirl' as const,
        origin: marker.position,
        yaw: (-marker.rotation.y * Math.PI) / 180,
        world: parseMeshWorld(
          new Uint8Array(
            await (
              await fetch(
                '/__local-roms/hamsterball/Levels/Level3-Swirl.MESHWORLD',
              )
            ).arrayBuffer(),
          ),
        ),
      };
      const world = { ...source, spawn1P: safe, safeSpots: [safe] };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
        [prop],
      );
      const physics = await createHamsterballPhysics(view.scene, world, false, [
        prop,
      ]);
      const sim = createHamsterballSimulation(
        world,
        getHamsterballCourse(3)!,
        physics,
        false,
        [0, 0],
        () => 0.5,
        [prop],
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      for (let i = 0; i < Math.round(fps / 3); i++) sim.step(1 / fps, []);
      physics.setMarbleVelocity?.(0, { x: 2, y: 0, z: 0 });
      const lives: string[] = [];
      let minimum = Infinity;
      let maxVy = 0;
      let dizzy = 0;
      let closest = Infinity;
      const hops: unknown[] = [];
      let stopped = false;
      for (let i = 0; i < 4 * fps; i++) {
        const previous = sim.snapshot.players[0]!.position;
        const dx = marker.position.x - previous.x,
          dz = marker.position.z - previous.z,
          distance = Math.hypot(dx, dz);
        if (distance < 2 && !stopped) {
          physics.setMarbleVelocity?.(0, { x: 0, y: 0, z: 0 });
          stopped = true;
        }
        const snap = sim.step(1 / fps, [
            {
              x: stopped ? 0 : dx / distance,
              z: stopped ? 0 : dz / distance,
              boost: false,
              agility: 1,
            },
          ]),
          p = snap.players[0]!;
        if (lives.at(-1) !== p.life) lives.push(p.life);
        minimum = Math.min(minimum, p.position.y);
        closest = Math.min(
          closest,
          Math.hypot(
            p.position.x - marker.position.x,
            p.position.z - marker.position.z,
          ),
        );
        if (p.velocity.y > 1)
          hops.push({
            i,
            pos: p.position,
            v: p.velocity,
            grounded: p.grounded,
          });
        maxVy = Math.max(maxVy, p.velocity.y);
        dizzy += snap.events.filter((e) => e.type === 'dizzy').length;
        view.sync(snap, 1 / fps);
      }
      const last = sim.snapshot.players[0]!;
      const result = {
        lives,
        maxVy,
        dizzy,
        closest,
        hops,
        minimum,
        last: { life: last.life, position: last.position },
        physical: physics.readMarble(0),
      };
      physics.dispose();
      view.dispose();
      engine.dispose();
      return result;
    }, fps);
    // A center distance below 3 proves entry well inside the 5.14-radius rim.
    expect(result.closest, JSON.stringify(result)).toBeLessThan(3);
    expect(result.maxVy, JSON.stringify(result)).toBeLessThan(1);
    expect(result.dizzy, JSON.stringify(result)).toBe(0);
  });

for (const mode of ['1P', '2P'] as const)
  test(`ChaChaBall campaign includes Cascade between Beginner and Intermediate in ${mode}, preserving scores`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
        )
      ).ok(),
      'Requires local Hamsterball assets',
    );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    const levels: number[] = [];
    page.on('response', (response) => {
      const match = /\/Levels\/Level([123]|Cascade)\.MESHWORLD$/.exec(
        response.url(),
      );
      if (match && response.ok())
        levels.push(match[1] === 'Cascade' ? 4 : Number(match[1]));
    });
    // Test-only goal relocation exercises the real simulation, loader and UI.
    // It avoids making a campaign-transition test depend on an entire playthrough.
    await page.route(
      '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
      async (route) => {
        const response = await route.fetch();
        const original = await response.text();
        const body =
          original.replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationForCampaignTest(',
          ) +
          `
      export function createHamsterballSimulation(world,...args) {
        const points=${mode === '1P' ? '[world.spawn1P]' : 'world.spawn2P'};
        const min=axis=>Math.min(...points.map(p=>p[axis]))-3;
        const max=axis=>Math.max(...points.map(p=>p[axis]))+3;
        return createHamsterballSimulationForCampaignTest({...world,goalBounds:{minX:min('x'),maxX:max('x'),minY:min('y'),maxY:max('y'),minZ:min('z'),maxZ:max('z')}},...args);
      }
    `;
        await route.fulfill({ response, body });
      },
    );
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(4);
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: 'Beginner Race' })
      .getByRole('button', { name: mode, exact: true })
      .click();
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 1',
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText('Cascade Race');
    const score1 = Number(await page.locator('#hud-score').textContent());
    const score2 = Number.parseInt(
      (await page.locator('#hud-score-p2').textContent())!,
      10,
    );
    expect(score1).toBeGreaterThan(0);
    if (mode === '2P') expect(score2).toBeGreaterThan(0);
    // First transition occurs automatically after the normal post-goal delay.
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 2',
      { timeout: 10000 },
    );
    await expect(page.locator('#hud-score')).toHaveText(String(score1));
    if (mode === '2P')
      await expect(page.locator('#hud-score-p2')).toContainText(`${score2} ·`);
    await expect(page.locator('#btn-players')).toHaveText(`Mode: ${mode}`);
    await expect(page.locator('#level-select')).toHaveValue('hb-4');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText(
      'Intermediate Race',
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 3',
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-2');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    const cumulative1 = Number(await page.locator('#hud-score').textContent());
    const cumulative2 = Number.parseInt(
      (await page.locator('#hud-score-p2').textContent())!,
      10,
    );
    expect(cumulative1).toBeGreaterThan(score1);
    if (mode === '2P') expect(cumulative2).toBeGreaterThan(score2);
    // Space may skip the second post-goal delay, without starting Marble Madness.
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 4',
    );
    await expect(page.locator('#hud-score')).toHaveText(String(cumulative1));
    if (mode === '2P')
      await expect(page.locator('#hud-score-p2')).toContainText(
        `${cumulative2} ·`,
      );
    await expect(page.locator('#btn-players')).toHaveText(`Mode: ${mode}`);
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText(
      'All available ChaChaBall',
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('ATTRACT');

    expect(levels).toEqual([1, 4, 2, 3]);
    expect(errors).toEqual([]);
  });

test('Pipsqueak persists and loads the native easy Dizzy variants and original tar meshes', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get('/__local-roms/hamsterball/Meshes/TarBubble.MESH')
    ).ok(),
    'Requires local native meshes',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballScene.ts*',
    async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      await route.fulfill({
        response,
        body:
          original.replace(
            'export function createHamsterballScene(',
            'function createHamsterballSceneForEasyTest(',
          ) +
          `
   export function createHamsterballScene(...args){
    const view=createHamsterballSceneForEasyTest(...args),world=args[1],props=args[3]||[];
    window.easyWorld={opponents:world.badBalls.length,gluebies:world.markers.filter(m=>m.name.toUpperCase().startsWith('GLUEBIE')).length,tipper:props.filter(p=>p.motion==='tipper').length,swirlStep:props.find(p=>p.motion==='swirl')?.swirlDegreesPerTick,bubbleVertices:world.tarBubbleMesh.positions.length/3,coatingVertices:world.tarCoatingMesh.positions.length/3};
    return view;
   }
  `,
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page.getByLabel('ChaChaBall difficulty').selectOption('pipsqueak');
  await expect(
    page.locator('.hb-course-row').filter({ hasText: 'Dizzy Race' }),
  ).toContainText('45s');
  await page.reload();
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.getByLabel('ChaChaBall difficulty')).toHaveValue(
    'pipsqueak',
  );
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Dizzy Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  await expect(page.locator('#hud-timer')).toContainText('45');
  const world = await page.evaluate(
    () => (window as unknown as { easyWorld: unknown }).easyWorld,
  );
  expect(world).toEqual({
    opponents: 0,
    gluebies: 0,
    tipper: 0,
    swirlStep: 0.25,
    bubbleVertices: 109,
    coatingVertices: 104,
  });
  expect(errors).toEqual([]);
});

test('GlueStuck really loops during tar sinking and stops on leaving the course', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get('/__local-roms/hamsterball/Sounds/GlueStuck.ogg')
    ).ok(),
    'Requires local sounds',
  );
  await page.addInitScript(() => {
    const started: number[] = [],
      stopped: number[] = [];
    Object.assign(window, {
      tarAudioStarted: started,
      tarAudioStopped: stopped,
    });
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number,
    ) {
      if (this.loop && this.buffer) started.push(this.buffer.duration);
      if (duration === undefined) start.call(this, when, offset);
      else start.call(this, when, offset, duration);
    };
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      if (this.loop && this.buffer) stopped.push(this.buffer.duration);
      stop.call(this, when);
    };
  });
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
    async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      await route.fulfill({
        response,
        body:
          original.replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationForTarAudio(',
          ) +
          `
   export function createHamsterballSimulation(world,...args){return createHamsterballSimulationForTarAudio({...world,spawn1P:{x:102,y:-94.5,z:-64}},...args);}
  `,
      });
    },
  );
  await page.goto('/remaster.html');
  const duration = await page.evaluate(async () => {
    const context = new AudioContext();
    const buffer = await context.decodeAudioData(
      await (
        await fetch('/__local-roms/hamsterball/Sounds/GlueStuck.ogg')
      ).arrayBuffer(),
    );
    await context.close();
    return buffer.duration;
  });
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Dizzy Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('SINKING');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { tarAudioStarted: number[] }).tarAudioStarted,
      ),
    )
    .toContain(duration);
  await page.locator('#btn-attract').click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { tarAudioStopped: number[] }).tarAudioStopped,
      ),
    )
    .toContain(duration);
});

test('the original secret persists after reload and opens a playable two-player Dizzy Arena', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Dizzy.MESHWORLD',
      )
    ).ok(),
    'Requires local arena',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
    async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      await route.fulfill({
        response,
        body:
          original.replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationForSecretTest(',
          ) +
          `
   export function createHamsterballSimulation(world,...args){
    if(world.arena){
      args[0]={...args[0],timerSeconds:.2};
      const physics=args[1],read=physics.readMarble.bind(physics);
      physics.readMarble=index=>{const snap=read(index);return index===1?{...snap,position:{...snap.position,y:world.limitMinY-10}}:snap;};
    } else {
      const marker=world.markers.find(m=>m.name==='SECRETUNLOCK');
      if(marker)world={...world,spawn1P:marker.position};
    }
    return createHamsterballSimulationForSecretTest(world,...args);
   }
  `,
      });
    },
  );
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballScene.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballScene(',
            'function createHamsterballSceneForSecretTest(',
          ) +
          '\nexport function createHamsterballScene(...args){ const view=createHamsterballSceneForSecretTest(...args);window.secretView=view;return view;}',
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeDisabled();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Dizzy Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  await page.keyboard.press('Space');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('chachaball.progress.v1') ?? '{}')
            .dizzyArenaUnlocked,
      ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const view = (
          window as unknown as {
            secretView: ReturnType<typeof SceneModule.createHamsterballScene>;
          }
        ).secretView;
        return (
          view.scene.meshes.find((m) =>
            (
              m.material as StandardMaterial | null
            )?.diffuseTexture?.name.includes('LockTile2.png'),
          )?.visibility ?? 0
        );
      }),
    )
    .toBeGreaterThan(0.95);
  const redLock = await page.evaluate(async () => {
    const view = (
      window as unknown as {
        secretView: ReturnType<typeof SceneModule.createHamsterballScene>;
      }
    ).secretView;
    const scene = view.scene;
    await scene.whenReadyAsync();
    const redLock = scene.materials.some((m) =>
      (m as StandardMaterial).diffuseTexture?.name.includes('LockTile2.png'),
    );
    scene.getEngine().stopRenderLoop();
    const cam = scene.activeCamera! as FreeCamera;
    cam.position.set(106.8, -86.5, -56.2);
    cam.setTarget(cam.position.clone().set(102.825, -94.23, -50.166));
    scene.render();
    return redLock;
  });
  expect(redLock).toBe(true);
  await page.addStyleTag({
    content: '#remaster-banner { display:none!important; }',
  });
  await page.screenshot({ path: '/tmp/chachaball-secret-unlocked.png' });
  await page.reload();
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeEnabled();
  // Revisit the lock with an already persisted unlock: announcement is per run.
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Dizzy Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  await page.keyboard.press('Space');
  await expect(page.locator('#banner-title')).toHaveText('ARENA UNLOCKED!');
  await expect(page.locator('#remaster-banner')).toBeVisible();
  await page.reload();
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page.locator('#btn-hb-dizzy-arena').click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY ARENA');
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('MATCH OVER');
  await expect(page.locator('#banner-title')).toHaveText('PLAYER 1 WINS!');
  await expect(page.locator('#hud-score')).toHaveText('1');
  await page.screenshot({ path: '/tmp/chachaball-dizzy-arena.png' });
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('VICTORY!');
  expect(errors).toEqual([]);
});

for (const fps of [30, 60, 120]) {
  test(`flat native drawbridge edges do not eject the marble at ${fps} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level2.MESHWORLD',
        )
      ).ok(),
      'Requires local Hamsterball assets',
    );
    await page.route('**/hamsterball-bridge-regression', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<canvas width="960" height="720"></canvas>',
      }),
    );
    await page.goto('/hamsterball-bridge-regression');
    const results = await page.evaluate(async (fps) => {
      const { Engine } = (await import(
        '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
      )) as typeof EngineModule;
      const { parseMeshWorld } = (await import(
        '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
      )) as typeof ParserModule;
      const { createHamsterballScene } = (await import(
        '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
      )) as typeof SceneModule;
      const { createHamsterballPhysics } = (await import(
        '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
      )) as typeof PhysicsModule;
      const load = async (file: string) =>
        parseMeshWorld(
          new Uint8Array(
            await (
              await fetch('/__local-roms/hamsterball/Levels/' + file)
            ).arrayBuffer(),
          ),
        );
      const world = await load('Level2.MESHWORLD');
      const marker = world.markers.find((m) => m.name === 'BRIDGE')!;
      const prop = {
        world: await load('Level2-Bridge.MESHWORLD'),
        origin: marker.position,
        yaw: (-marker.rotation.y * Math.PI) / 180,
        motion: 'drawbridge' as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
        [prop],
      );
      const physics = await createHamsterballPhysics(view.scene, world, false, [
        prop,
      ]);
      const { createHamsterballSimulation } = (await import(
        '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
      )) as typeof SimulationModule;
      const { getHamsterballCourse } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const samples = [];
      for (const start of [
        { x: -8.3, z: 0, vx: 4, vz: 0 },
        { x: -3, z: -3.3, vx: 0, vz: 4 },
        { x: -3, z: 3.3, vx: 0, vz: -4 },
      ]) {
        const spawn = {
          x: marker.position.x + start.x,
          y: marker.position.y,
          z: marker.position.z + start.z,
        };
        physics.teleportMarble(0, { ...spawn, y: spawn.y + 0.35 });
        const sim = createHamsterballSimulation(
          { ...world, spawn1P: spawn },
          getHamsterballCourse(2)!,
          physics,
          false,
          [0, 0],
          () => 0.5,
          [prop],
        );
        sim.skipOpening();
        sim.setTimerFrozen(true);
        physics.setMarbleKinematic(0, true);
        // Advance past lowering, then cross each edge entirely during the flat phase.
        for (let i = 0; i < 80; i++) sim.step(0.011, []);
        physics.setMarblePosition?.(0, {
          x: marker.position.x + start.x,
          y: marker.position.y,
          z: marker.position.z + start.z,
        });
        physics.setMarbleKinematic(0, false);
        physics.setMarbleVelocity?.(0, { x: start.vx, y: 0, z: start.vz });
        let maxSpeed = 0,
          maxUp = 0;
        for (let i = 0; i < Math.round(fps * 0.66); i++) {
          sim.step(1 / fps, []);
          const state = sim.snapshot.players[0]!;
          maxSpeed = Math.max(
            maxSpeed,
            Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z),
          );
          maxUp = Math.max(maxUp, state.velocity.y);
        }
        const final = sim.snapshot.players[0]!;
        samples.push({
          maxSpeed,
          maxUp,
          grounded: final.grounded,
          progress:
            (final.position.x - marker.position.x - start.x) * start.vx +
            (final.position.z - marker.position.z - start.z) * start.vz,
        });
      }
      const spawn = {
        x: marker.position.x - 5,
        y: marker.position.y,
        z: marker.position.z,
      };
      physics.teleportMarble(0, spawn);
      const sim = createHamsterballSimulation(
        { ...world, spawn1P: spawn },
        getHamsterballCourse(2)!,
        physics,
        false,
        [0, 0],
        () => 0.5,
        [prop],
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      physics.setMarbleKinematic(0, true);
      for (let i = 0; i < 180; i++) sim.step(0.011, []);
      physics.setMarblePosition?.(0, spawn);
      physics.setMarbleKinematic(0, false);
      physics.setMarbleVelocity?.(0, { x: 0, y: 0, z: 0 });
      let risingUp = 0,
        dizzy = 0,
        groundedFrames = 0;
      for (let i = 0; i < Math.round(fps * 0.66); i++) {
        const snap = sim.step(1 / fps, []),
          player = snap.players[0]!;
        risingUp = Math.max(risingUp, player.velocity.y);
        dizzy += snap.events.filter((e) => e.type === 'dizzy').length;
        if (player.grounded) groundedFrames++;
      }
      const rising = {
        up: risingUp,
        dizzy,
        groundedFrames,
        height: sim.snapshot.players[0]!.position.y - marker.position.y,
        life: sim.snapshot.players[0]!.life,
      };
      physics.dispose();
      view.dispose();
      engine.dispose();
      return { samples, rising };
    }, fps);
    expect(results.rising, JSON.stringify(results)).toMatchObject({
      up: 0,
      dizzy: 0,
      life: 'active',
    });
    expect(results.rising.height).toBeGreaterThan(0.5);
    expect(results.rising.groundedFrames).toBeGreaterThan(fps * 0.5);
    for (const sample of results.samples) {
      expect(sample.maxSpeed, JSON.stringify(results)).toBeLessThan(5);
      expect(sample.maxUp, JSON.stringify(results)).toBeLessThan(1.5);
      expect(sample.progress, JSON.stringify(results)).toBeGreaterThan(3);
      expect(sample.grounded).toBe(true);
    }
  });
}

test('native Dizzy Arena has a rotating solid center, themed stands, elimination HUD and descending respawn', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Dizzy.MESHWORLD',
      )
    ).ok(),
    'Requires local arena',
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      'chachaball.progress.v1',
      JSON.stringify({
        version: 1,
        difficulty: 'normal',
        dizzyArenaUnlocked: true,
      }),
    ),
  );
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationActual(',
          ) +
          '\nexport function createHamsterballSimulation(...args){ const sim=createHamsterballSimulationActual(...args); window.arenaTest={sim,world:args[0],physics:args[2],props:args[6]};return sim; }',
      });
    },
  );
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballScene.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballScene(',
            'function createHamsterballSceneActual(',
          ) +
          '\nexport function createHamsterballScene(...args){ const view=createHamsterballSceneActual(...args); window.arenaView=view;return view; }',
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page.locator('#btn-hb-dizzy-arena').click();
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('RUMBLE');
  const result = await page.evaluate(() => {
    const { sim, world, physics, props } = (
      window as unknown as {
        arenaTest: {
          sim: ReturnType<typeof SimulationModule.createHamsterballSimulation>;
          world: ParserModule.ParsedMeshWorld;
          physics: Awaited<
            ReturnType<typeof PhysicsModule.createHamsterballPhysics>
          >;
          props: Parameters<typeof SceneModule.createHamsterballScene>[3];
        };
        arenaView: ReturnType<typeof SceneModule.createHamsterballScene>;
      }
    ).arenaTest;
    const view = (
      window as unknown as {
        arenaView: ReturnType<typeof SceneModule.createHamsterballScene>;
      }
    ).arenaView;
    sim.setTimerFrozen(true);
    const spinner = props!.find((p) => p.motion === 'arenaSwirl')!;
    physics.teleportMarble(0, {
      x: spinner.origin.x + 2,
      y: spinner.origin.y + 0.02,
      z: spinner.origin.z,
    });
    for (let n = 0; n < 40; n++) sim.step(0.011, []);
    const solidCenter = sim.snapshot.players[0]!.grounded;
    const start = sim.snapshot.players[0]!.position;
    for (let n = 0; n < 50; n++) sim.step(0.011, []);
    const moved = Math.hypot(
      sim.snapshot.players[0]!.position.x - start.x,
      sim.snapshot.players[0]!.position.z - start.z,
    );
    physics.teleportMarble(0, { x: 30, y: world.limitMinY - 10, z: 0 });
    let highest = -Infinity,
      lowest = Infinity,
      sawPlatform = false,
      released = false;
    for (let n = 0; n < 320; n++) {
      const snap = sim.step(0.011, []),
        lift = snap.hamsterballArenaLifts?.find((l) => l.player === 1);
      if (lift) {
        sawPlatform = true;
        highest = Math.max(highest, lift.y);
        lowest = Math.min(lowest, lift.y);
      }
      if (sawPlatform && snap.players[0]!.life === 'active') {
        released = true;
        break;
      }
    }
    view.sync(sim.snapshot, 0.016);
    return {
      solidCenter,
      moved,
      sawPlatform,
      released,
      highest,
      lowest,
      scores: sim.snapshot.players.map((p) => p.score),
      pink: world.batches.some((b) =>
        b.material.textures.includes('PinkChecker.bmp'),
      ),
      lifts: Boolean(world.arenaSpawnMesh),
      meshes: spinner.world.positions.length,
      camera: view.scene.activeCamera!.position.asArray(),
      hudFont: parseFloat(
        getComputedStyle(document.querySelector('#hud-score')!).fontSize,
      ),
    };
  });
  expect(result.solidCenter).toBe(true);
  expect(result.moved).toBeGreaterThan(0.1);
  expect(result.sawPlatform).toBe(true);
  expect(result.released).toBe(true);
  expect(result.highest).toBeGreaterThan(17);
  expect(result.lowest).toBeLessThan(3);
  expect(result.scores).toEqual([0, 1]);
  expect(result.pink).toBe(false);
  expect(result.lifts).toBe(true);
  expect(result.meshes).toBeGreaterThan(0);
  expect(result.camera[0]).toBeCloseTo(0, 1);
  expect(result.hudFont).toBeGreaterThan(60);
  await page.screenshot({ path: '/tmp/chachaball-arena-native-support.png' });
});

test('ChaCha and brown-haired Dédé cheer in the forward-only two-player introduction with course shadows', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level1.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball',
  );
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillText;
    const labels: string[] = [];
    (window as unknown as { jerseyLabels: string[] }).jerseyLabels = labels;
    CanvasRenderingContext2D.prototype.fillText = function (
      text,
      x,
      y,
      maxWidth,
    ) {
      labels.push(text);
      if (maxWidth === undefined) original.call(this, text, x, y);
      else original.call(this, text, x, y, maxWidth);
    };
  });
  for (const [module, factory, target] of [
    ['createHamsterballSimulation', 'createHamsterballSimulation', 'introSim'],
    ['createHamsterballScene', 'createHamsterballScene', 'introView'],
  ]) {
    await page.route(
      `**/src/remaster/hamsterball/${module}.ts*`,
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body:
            (await response.text()).replace(
              `export function ${factory}(`,
              `function ${factory}Actual(`,
            ) +
            `\nexport function ${factory}(...args){const value=${factory}Actual(...args);window.${target}=value;return value;}`,
        });
      },
    );
  }
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Beginner Race' })
    .getByRole('button', { name: '2P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('BEGINNER RACE');
  const result = await page.evaluate(() => {
    const typed = window as unknown as {
      introSim: ReturnType<typeof SimulationModule.createHamsterballSimulation>;
      introView: ReturnType<typeof SceneModule.createHamsterballScene>;
      jerseyLabels: string[];
    };
    const sim = typed.introSim,
      view = typed.introView;
    // Seek into the original ten-second opening, where the authored cheer peaks.
    sim.step(8.25, []);
    view.sync(sim.snapshot, 0.016);
    const boy = view.scene.getTransformNodeByName('chachaball-2-boy')!;
    const arm = view.scene.getTransformNodeByName('chachaball-2-arm-l')!;
    const hair = view.scene.getMaterialByName(
      'chachaball-2-hair',
    )! as StandardMaterial;
    const camera = view.scene.activeCamera!;
    return {
      labels: typed.jerseyLabels,
      hair: hair.diffuseColor.asArray(),
      jump: boy.position.y,
      raisedArm: arm.rotation.x,
      camera: camera.position.asArray(),
      courseCaster: view.scene.lights[1]!.getShadowGenerator()!
        .getShadowMap()!
        .renderList!.some((mesh) => mesh.name.startsWith('hb-mesh-')),
      shadowCasters:
        view.scene.lights[1]!.getShadowGenerator()!.getShadowMap()!.renderList!
          .length,
    };
  });
  expect(result.labels).toContain('ChaCha');
  expect(result.labels).toContain('Dédé');
  expect(result.hair[0]).toBeCloseTo(0.33);
  expect(result.hair[1]).toBeCloseTo(0.16);
  expect(result.jump).toBeGreaterThan(0.07);
  expect(result.raisedArm).toBeLessThan(-2.5);
  expect(result.shadowCasters).toBeGreaterThan(0);
  expect(result.courseCaster).toBe(true);
  await page.screenshot({ path: '/tmp/chachaball-dede-cheer.png' });
});

test('the native-width secret platforms can be crossed without bouncing off and reveal the colored lock', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local level 3',
  );
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationActual(',
          ) +
          `
    export function createHamsterballSimulation(world,...args){
      const first=world.markers.find(m=>m.name==='SECRET');
      if(first)world={...world,spawn1P:{x:first.position.x,y:first.position.y+.59375,z:first.position.z-.8}};
      const sim=createHamsterballSimulationActual(world,...args);window.secretWalk={sim,physics:args[1],props:args[5]};return sim;
    }`,
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Dizzy Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('DIZZY RACE');
  const result = await page.evaluate(() => {
    const { sim, physics, props } = (
      window as unknown as {
        secretWalk: {
          sim: ReturnType<typeof SimulationModule.createHamsterballSimulation>;
          physics: Awaited<
            ReturnType<typeof PhysicsModule.createHamsterballPhysics>
          >;
          props: NonNullable<
            Parameters<typeof SceneModule.createHamsterballScene>[3]
          >;
        };
      }
    ).secretWalk;
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const first = props.find((p) => p.motion === 'secret')!,
      last = props.find((p) => p.motion === 'secretUnlock')!;
    const xValues = [...first.world.positions].filter((_, i) => i % 3 === 0);
    let maxUp = 0,
      failed = false,
      stopped = false;
    for (let n = 0; n < 600; n++) {
      const player = sim.snapshot.players[0]!;
      if (player.position.z > last.origin.z - 0.4) {
        physics.setMarbleVelocity?.(0, { x: 0, y: 0, z: 0 });
        stopped = true;
      }
      const snap = sim.step(0.011, [
        { x: 0, z: stopped ? 0 : 0.15, boost: false, agility: 1 },
      ]);
      maxUp = Math.max(maxUp, snap.players[0]!.velocity.y);
      failed ||= snap.players[0]!.life !== 'active';
      if (stopped && n > 400) break;
    }
    return {
      width: Math.max(...xValues) - Math.min(...xValues),
      maxUp,
      failed,
      stopped,
      unlocked: sim.snapshot.hamsterballSecretUnlocked,
      final: sim.snapshot.players[0]!.position,
      last: last.origin,
    };
  });
  expect(result.width).toBeCloseTo(2.375);
  expect(result.failed, JSON.stringify(result)).toBe(false);
  expect(result.stopped, JSON.stringify(result)).toBe(true);
  expect(result.unlocked, JSON.stringify(result)).toBe(true);
  expect(result.maxUp, JSON.stringify(result)).toBeLessThan(1.5);
});

test('all four authored flyovers advance forward and hold the final closeup', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local authored camera loci',
  );
  await page.goto('/remaster.html');
  const results = await page.evaluate(async () => {
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballCameraPath, sampleHamsterballOpeningToRef } =
      (await import(
        '/src/remaster/hamsterball/hamsterballCamera.ts'.toString()
      )) as typeof CameraModule;
    const results = [];
    for (const [index, file] of [
      'Level1',
      'LevelCascade',
      'Level2',
      'Level3',
    ].entries()) {
      const level = index + 1;
      const world = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch(`/__local-roms/hamsterball/Levels/${file}.MESHWORLD`)
          ).arrayBuffer(),
        ),
      );
      const path = createHamsterballCameraPath(world);
      const a = {
          position: { x: 0, y: 0, z: 0 },
          target: { x: 0, y: 0, z: 0 },
        },
        b = structuredClone(a);
      sampleHamsterballOpeningToRef(path, 0, 1, 1.77, a);
      let minimumForward = Infinity;
      for (let n = 1; n <= 600; n++) {
        sampleHamsterballOpeningToRef(path, n / 600, 1, 1.77, b);
        minimumForward = Math.min(
          minimumForward,
          (b.position.x - a.position.x) * (a.target.x - a.position.x) +
            (b.position.z - a.position.z) * (a.target.z - a.position.z),
        );
        Object.assign(a.position, b.position);
        Object.assign(a.target, b.target);
      }
      sampleHamsterballOpeningToRef(path, 0.8, 1, 1.77, b);
      results.push({
        level,
        minimumForward,
        hold: Math.hypot(
          a.position.x - b.position.x,
          a.position.y - b.position.y,
          a.position.z - b.position.z,
        ),
      });
    }
    return results;
  });
  for (const result of results) {
    expect(
      result.minimumForward,
      JSON.stringify(result),
    ).toBeGreaterThanOrEqual(-1e-6);
    expect(result.hold).toBe(0);
  }
});

for (const fps of [30, 60, 120])
  test(`resting on the native waterwheel at ${fps} Hz does not bounce or stun the marble`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level3-WaterWheel.MESHWORLD',
        )
      ).ok(),
      'Requires local wheel',
    );
    await page.route('**/hamsterball-wheel-regression', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<canvas width="960" height="720"></canvas>',
      }),
    );
    await page.goto('/hamsterball-wheel-regression');
    const result = await page.evaluate(async (fps) => {
      const { Engine } = (await import(
        '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
      )) as typeof EngineModule;
      const { parseMeshWorld, mergeSubMeshWorld } = (await import(
        '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
      )) as typeof ParserModule;
      const { createHamsterballScene } = (await import(
        '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
      )) as typeof SceneModule;
      const { createHamsterballPhysics } = (await import(
        '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
      )) as typeof PhysicsModule;
      const { createHamsterballSimulation } = (await import(
        '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
      )) as typeof SimulationModule;
      const { getHamsterballCourse } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const load = async (file: string) =>
        parseMeshWorld(
          new Uint8Array(
            await (
              await fetch('/__local-roms/hamsterball/Levels/' + file)
            ).arrayBuffer(),
          ),
        );
      const source = await load('Level3.MESHWORLD'),
        wheel = await load('Level3-WaterWheel.MESHWORLD');
      const marker = source.markers.find((m) => m.name === 'WaterWheel')!;
      const candidates: number[][] = [];
      for (const batch of wheel.batches)
        if (batch.name.startsWith('N:WATERWHEEL'))
          for (let n = 0; n < batch.indices.length; n += 3) {
            const ids = batch.indices.slice(n, n + 3),
              center = [0, 1, 2].map(
                (k) =>
                  ids.reduce((sum, i) => sum + wheel.positions[i * 3 + k]!, 0) /
                  3,
              ),
              normalY =
                ids.reduce((sum, i) => sum + wheel.normals[i * 3 + 1]!, 0) / 3;
            if (normalY > 0.8 && Math.abs(center[0]!) < 1.1 && center[1]! > 2)
              candidates.push(center);
          }
      candidates.sort((a, b) => b[1]! - a[1]!);
      const point = candidates[0]!;
      const spawn = {
        x: marker.position.x + point[0]!,
        y: marker.position.y + point[1]! + 0.05,
        z: marker.position.z + point[2]!,
      };
      const world = {
        ...mergeSubMeshWorld(
          source,
          {
            ...wheel,
            batches: wheel.batches.filter((b) => b.name.startsWith('S:AXLE')),
          },
          marker.position,
        ),
        spawn1P: spawn,
      };
      const prop = {
        origin: marker.position,
        motion: 'waterwheel' as const,
        world: {
          ...wheel,
          batches: wheel.batches.filter((b) => !b.name.startsWith('S:AXLE')),
        },
      };
      const engine = new Engine(document.querySelector('canvas')!, true),
        view = createHamsterballScene(
          engine,
          world,
          '/__local-roms/hamsterball/Textures/',
          [prop],
        );
      const physics = await createHamsterballPhysics(view.scene, world, false, [
        prop,
      ]);
      const sim = createHamsterballSimulation(
        world,
        getHamsterballCourse(3)!,
        physics,
        false,
        [0, 0],
        () => 0.5,
        [prop],
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      let maxUp = 0,
        dizzy = 0,
        maxRestSpeed = 0,
        grounded = 0;
      for (let n = 0; n < fps * 2; n++) {
        const snap = sim.step(1 / fps, []),
          player = snap.players[0]!;
        maxUp = Math.max(maxUp, player.velocity.y);
        if (n / fps >= 1 && n / fps <= 1.6)
          maxRestSpeed = Math.max(
            maxRestSpeed,
            Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z),
          );
        dizzy += snap.events.filter((e) => e.type === 'dizzy').length;
        if (player.grounded) grounded++;
        view.sync(snap, 1 / fps);
      }
      const result = {
        maxUp,
        dizzy,
        maxRestSpeed,
        grounded,
        drop: spawn.y - sim.snapshot.players[0]!.position.y,
        life: sim.snapshot.players[0]!.life,
      };
      physics.dispose();
      view.dispose();
      engine.dispose();
      return result;
    }, fps);
    expect(result.maxUp, JSON.stringify(result)).toBeLessThan(1);
    expect(result.dizzy, JSON.stringify(result)).toBe(0);
    expect(result.maxRestSpeed, JSON.stringify(result)).toBeLessThan(1.5);
    expect(result.grounded, JSON.stringify(result)).toBeGreaterThan(fps * 0.8);
    expect(result.drop).toBeGreaterThan(3);
    expect(result.life).toBe('active');
  });

test('Cascade Race uses its orange original course, bumper response and native music between Beginner and Intermediate', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get('/__local-roms/hamsterball/Music/level4.wav')
    ).ok(),
    'Requires local Cascade music',
  );
  await page.addInitScript(() => {
    const songs: number[][] = [];
    (window as unknown as { cascadeSongs: number[][] }).cascadeSongs = songs;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number,
    ) {
      if (this.loop && this.buffer && this.buffer.duration > 20)
        songs.push([this.buffer.duration, this.loopStart, this.loopEnd]);
      if (duration === undefined) start.call(this, when, offset);
      else start.call(this, when, offset, duration);
    };
  });
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationActual(',
          ) +
          '\nexport function createHamsterballSimulation(...args){const sim=createHamsterballSimulationActual(...args);window.cascadeTest={sim,physics:args[2],world:args[0]};return sim;}',
      });
    },
  );
  await page.route(
    '**/src/remaster/hamsterball/createHamsterballScene.ts*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()).replace(
            'export function createHamsterballScene(',
            'function createHamsterballSceneActual(',
          ) +
          '\nexport function createHamsterballScene(...args){const view=createHamsterballSceneActual(...args);window.cascadeView=view;return view;}',
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(4);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('.hb-course-name')).toHaveText([
    'Level 1 · Beginner Race',
    'Level 2 · Cascade Race',
    'Level 3 · Intermediate Race',
    'Level 4 · Dizzy Race',
  ]);
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Cascade Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText(
    'CHACHABALL 2 · CASCADE RACE',
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { cascadeSongs: number[][] }).cascadeSongs
            .length,
      ),
    )
    .toBeGreaterThan(0);
  const result = await page.evaluate(async () => {
    const typed = window as unknown as {
      cascadeTest: {
        sim: ReturnType<typeof SimulationModule.createHamsterballSimulation>;
        physics: Awaited<
          ReturnType<typeof PhysicsModule.createHamsterballPhysics>
        >;
        world: ParserModule.ParsedMeshWorld;
      };
      cascadeView: ReturnType<typeof SceneModule.createHamsterballScene>;
      cascadeSongs: number[][];
    };
    const { sim, physics, world } = typed.cascadeTest,
      view = typed.cascadeView;
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const bumper = world.batches.find((b) => b.name === 'N:BUMPER1')!;
    const bumperMesh = view.scene.meshes.find(
      (m) =>
        m.name.startsWith('hb-mesh-') &&
        m.getIndices()?.[0] === bumper.indices[0],
    )!;
    const bumperMaterial = bumperMesh.material as StandardMaterial;
    view.sync(
      { ...sim.snapshot, hamsterballBumperFlashes: { 'N:BUMPER1': 1 } },
      0,
    );
    const whiteFlash = bumperMaterial.diffuseColor.asArray();
    view.sync({ ...sim.snapshot, hamsterballBumperFlashes: {} }, 0);
    const blackRest = bumperMaterial.diffuseColor.asArray();
    const renderedTriangles = new Set<string>();
    for (const mesh of view.scene.meshes.filter((m) =>
      m.name.startsWith('hb-mesh-'),
    )) {
      const indices = mesh.getIndices()!;
      for (let i = 0; i < indices.length; i += 3)
        renderedTriangles.add(
          `${indices[i]},${indices[i + 1]},${indices[i + 2]}`,
        );
    }
    let grayHelpers = 0,
      visibleGrayHelpers = 0;
    for (const batch of world.batches) {
      if (batch.name !== '' || batch.material.diffuse.a !== 0) continue;
      for (let i = 0; i < batch.indices.length; i += 3) {
        grayHelpers++;
        if (renderedTriangles.has(batch.indices.slice(i, i + 3).join(',')))
          visibleGrayHelpers++;
      }
    }
    const ids = bumper.indices.slice(0, 3),
      center = [0, 1, 2].map(
        (k) => ids.reduce((s, i) => s + world.positions[i * 3 + k]!, 0) / 3,
      ),
      normal = [0, 1, 2].map(
        (k) => ids.reduce((s, i) => s + world.normals[i * 3 + k]!, 0) / 3,
      );
    const length = Math.hypot(...normal);
    for (let k = 0; k < 3; k++) normal[k] = normal[k]! / length;
    physics.teleportMarble(0, {
      x: center[0]! + normal[0]! * 0.68,
      y: center[1]! + normal[1]! * 0.68 - 0.675,
      z: center[2]! + normal[2]! * 0.68,
    });
    physics.setMarbleVelocity?.(0, {
      x: Math.hypot(normal[0]!, normal[2]!) < 0.1 ? 3 : -normal[0]! * 3,
      y: -normal[1]! * 3,
      z: -normal[2]! * 3,
    });
    let hit = false,
      flash = 0,
      afterSpeed = 0,
      maxSpeed = 0;
    for (let n = 0; n < 20; n++) {
      const snap = sim.step(0.011, []);
      hit ||= snap.events.some(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Bumper',
      );
      flash = Math.max(
        flash,
        snap.hamsterballBumperFlashes?.['N:BUMPER1'] ?? 0,
      );
      if (n > 0)
        afterSpeed = Math.max(
          afterSpeed,
          Math.hypot(snap.players[0]!.velocity.x, snap.players[0]!.velocity.z),
        );
      maxSpeed = Math.max(
        maxSpeed,
        Math.hypot(snap.players[0]!.velocity.x, snap.players[0]!.velocity.z),
      );
    }
    const flagCasters = view.scene.lights[1]!.getShadowGenerator()!
      .getShadowMap()!
      .renderList!.filter((m) => m.name.startsWith('hb-flag-')).length;
    const eightBall = view.scene.meshes.find((m) =>
      m.name.startsWith('hb-native-8ball-'),
    );
    physics.teleportMarble(0, { ...world.spawn1P, y: world.spawn1P.y + 5 });
    physics.setMarbleVelocity?.(0, { x: 22, y: 0, z: 0 });
    physics.step(0.011);
    const nativeVelocity = physics.readMarble(0).velocity.x;
    sim.reset();
    sim.skipOpening();
    sim.setTimerFrozen(true);
    for (let n = 0; n < 40; n++) sim.step(0.011, []);
    view.sync(sim.snapshot, 0.016);
    await view.scene.whenReadyAsync();
    return {
      hit,
      whiteFlash,
      blackRest,
      grayHelpers,
      visibleGrayHelpers,
      flash,
      maxSpeed,
      afterSpeed,
      nativeVelocity,
      orange: world.batches.some((b) =>
        b.material.textures.includes('OrangeChecker.bmp'),
      ),
      song: typed.cascadeSongs[0],
      flagCasters,
      eightBall: Boolean(eightBall),
    };
  });
  expect(result.hit, JSON.stringify(result)).toBe(true);
  expect(result.whiteFlash).toEqual([1, 1, 1]);
  expect(result.blackRest).toEqual([0, 0, 0]);
  expect(result.grayHelpers).toBeGreaterThan(0);
  expect(result.visibleGrayHelpers).toBe(0);
  expect(result.flash).toBe(1);
  expect(result.maxSpeed, JSON.stringify(result)).toBeGreaterThan(11.2);
  expect(result.nativeVelocity).toBeGreaterThan(21);
  expect(result.maxSpeed).toBeLessThan(23);
  expect(result.orange).toBe(true);
  expect(result.song![1]).toBeGreaterThan(11);
  expect(result.song![1]).toBeLessThan(11.2);
  expect(result.song![2]).toBeCloseTo(55.5506875, 3);
  expect(result.flagCasters).toBeGreaterThan(0);
  expect(result.eightBall).toBe(true);
  await page.screenshot({ path: '/tmp/chachaball-cascade-start.png' });
});

test('pipe openings preserve the surrounding Cascade and Dizzy walls in real Havok', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-wall-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-wall-regression');
  const results = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const results: number[] = [];
    for (const [file, x, y, z, nx, nz] of [
      ['LevelCascade.MESHWORLD', 49.012268, -24.865058, -12.384503, 1, 0],
      ['Level3.MESHWORLD', 25.578014, -48.7, 4.310271, 1, 0],
    ] as const) {
      const world = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/Levels/' + file)
          ).arrayBuffer(),
        ),
      );
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
      );
      const physics = await createHamsterballPhysics(view.scene, world, false);
      view.scene
        .getPhysicsEngine()!
        .setGravity(view.scene.activeCamera!.position.clone().set(0, 0, 0));
      for (const sign of [-1, 1]) {
        physics.teleportMarble(0, {
          x: x + nx * 0.8 * sign,
          y: y - 0.675,
          z: z + nz * 0.8 * sign,
        });
        physics.setMarbleKinematic!(0, false);
        physics.setMarbleVelocity!(0, {
          x: -nx * 4 * sign,
          y: 0,
          z: -nz * 4 * sign,
        });
        for (let i = 0; i < 45; i++) physics.step(0.011);
        const p = physics.readMarble(0).position;
        results.push(((p.x - x) * nx + (p.z - z) * nz) * sign);
      }
      physics.dispose();
      view.dispose();
      engine.dispose();
    }
    return results;
  });
  expect(results).toHaveLength(4);
  for (const distance of results) expect(distance).toBeGreaterThan(0.5);
});

test('Hamsterball flags cast visible animated shadows and GOAL visibly changes then resets', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level3.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-shadow-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1100" height="850"></canvas>',
    }),
  );
  await page.goto('/hamsterball-shadow-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const source = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level3.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const world = { ...source, spawn1P: { x: 174, y: -135, z: -125 } };
    const engine = new Engine(document.querySelector('canvas')!, true, {
      preserveDrawingBuffer: true,
    });
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(3)!,
      physics,
      false,
    );
    sim.skipOpening();
    view.sync(sim.snapshot, 0.1);
    await view.scene.whenReadyAsync();
    const camera = view.scene.activeCamera! as FreeCamera;
    const fixCamera = () => {
      camera.position.set(200, -111, -147);
      camera.setTarget(camera.position.clone().set(172, -141, -124));
    };
    fixCamera();
    const map = view.scene
      .getLightByName('hb-sun')!
      .getShadowGenerator()!
      .getShadowMap()!;
    const casters = [...map.renderList!];
    const capture = async () => {
      for (let i = 0; i < 5; i++) {
        view.scene.render();
        await view.scene.whenReadyAsync();
      }
      return new Uint8Array((await engine.readPixels(0, 0, 1100, 850))!.buffer);
    };
    await import(
      '/node_modules/.vite/deps/@babylonjs_core_Culling_ray.js'.toString()
    );
    const wallCache = new Map<number, boolean>();
    const isLeftWall = (pixel: number) => {
      if (pixel % 1100 >= 500) return false;
      if (!wallCache.has(pixel)) {
        const hit = view.scene.pick(
          pixel % 1100,
          849 - Math.floor(pixel / 1100),
          (m) => m.name.startsWith('hb-mesh-'),
        );
        const normal = hit?.getNormal(true);
        wallCache.set(pixel, !!normal && Math.abs(normal.y) < 0.25);
      }
      return wallCache.get(pixel)!;
    };
    const masks: number[][] = [];
    const wallMasks: number[][] = [];
    for (const dt of [0, 0.22]) {
      view.sync(sim.snapshot, dt);
      fixCamera();
      map.renderList = [];
      const off = await capture();
      map.renderList = casters.filter((m) =>
        m.name.startsWith('hb-flag-cloth-'),
      );
      const on = await capture();
      const pixels: number[] = [];
      for (let i = 0; i < off.length; i += 4)
        if (
          off[i]! +
            off[i + 1]! +
            off[i + 2]! -
            on[i]! -
            on[i + 1]! -
            on[i + 2]! >
          30
        )
          pixels.push(i / 4);
      masks.push(pixels);
      wallMasks.push(pixels.filter(isLeftWall));
    }
    const wallFirst = new Set(wallMasks[0]),
      wallSecond = new Set(wallMasks[1]);
    const first = new Set(masks[0]),
      second = new Set(masks[1]);
    const changed =
      [...first].filter((i) => !second.has(i)).length +
      [...second].filter((i) => !first.has(i)).length;
    map.renderList = casters;
    const cloth = view.scene.getMeshByName('hb-flag-cloth-0')!;
    const width = cloth.getBoundingInfo().boundingBox.extendSize.z * 2;
    const goal = view.scene.materials.find((m) =>
      (m as StandardMaterial).diffuseTexture?.name.includes(
        'GreyOutlineChecker',
      ),
    )! as StandardMaterial;
    view.sync({ ...sim.snapshot, goalOwner: 1 }, 0);
    fixCamera();
    const arrived = await capture();
    const green = goal.diffuseColor.g > goal.diffuseColor.r;
    view.sync({ ...sim.snapshot, goalOwner: undefined }, 0);
    fixCamera();
    const reset = await capture();
    let goalPixels = 0;
    for (let i = 0; i < arrived.length; i += 4)
      if (
        Math.abs(arrived[i]! - reset[i]!) +
          Math.abs(arrived[i + 1]! - reset[i + 1]!) +
          Math.abs(arrived[i + 2]! - reset[i + 2]!) >
        30
      )
        goalPixels++;
    const neutral = goal.diffuseColor.r === goal.diffuseColor.g;
    const fogged = await capture();
    const fogMode = view.scene.fogMode;
    view.scene.fogMode = 0;
    const clear = await capture();
    view.scene.fogMode = fogMode;
    const fog = view.scene.fogColor.asArray().map((c) => c * 255);
    let fadedPixels = 0;
    for (let i = 0; i < clear.length; i += 4) {
      const before =
        Math.abs(clear[i]! - fog[0]!) +
        Math.abs(clear[i + 1]! - fog[1]!) +
        Math.abs(clear[i + 2]! - fog[2]!);
      const after =
        Math.abs(fogged[i]! - fog[0]!) +
        Math.abs(fogged[i + 1]! - fog[1]!) +
        Math.abs(fogged[i + 2]! - fog[2]!);
      if (before - after > 30) fadedPixels++;
    }
    physics.dispose();
    view.dispose();
    engine.dispose();
    return {
      counts: masks.map((m) => m.length),
      wallCounts: wallMasks.map((m) => m.length),
      animatedWall:
        wallMasks[0]!.filter((i) => !wallSecond.has(i)).length +
        wallMasks[1]!.filter((i) => !wallFirst.has(i)).length,
      changed,
      width,
      green,
      neutral,
      goalPixels,
      fadedPixels,
    };
  });
  for (const count of result.counts) expect(count).toBeGreaterThan(10);
  expect(result.changed).toBeGreaterThan(30);
  for (const count of result.wallCounts) expect(count).toBeGreaterThan(50);
  expect(result.animatedWall).toBeGreaterThan(20);
  expect(result.width).toBeGreaterThan(2);
  expect(result.green).toBe(true);
  expect(result.neutral).toBe(true);
  expect(result.goalPixels).toBeGreaterThan(100);
  expect(result.fadedPixels).toBeGreaterThan(1000);
});

test('native goals support the marble and every authored GOAL image changes color on arrival', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level1.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-goals-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-goals-regression');
  const results = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const results = [];
    for (const [name, id] of [
      ['Level1', 1],
      ['LevelCascade', 4],
      ['Level2', 2],
      ['Level3', 3],
    ] as const) {
      const source = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch(
              '/__local-roms/hamsterball/Levels/' + name + '.MESHWORLD',
            )
          ).arrayBuffer(),
        ),
      );
      const g = source.goalBounds!;
      const spawn = {
        x: (g.minX + g.maxX) / 2,
        y: g.maxY + 2,
        z: (g.minZ + g.maxZ) / 2,
      };
      const world = { ...source, spawn1P: spawn };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
      );
      const phys = await createHamsterballPhysics(view.scene, world, false);
      phys.teleportMarble(0, spawn);
      phys.setMarbleKinematic!(0, false);
      for (let n = 0; n < 180; n++) phys.step(1 / 60);
      const landed = phys.readMarble(0);
      const sim = createHamsterballSimulation(
        world,
        getHamsterballCourse(id)!,
        phys,
        false,
      );
      sim.skipOpening();
      for (let n = 0; n < 180 && sim.snapshot.phase !== 'finished'; n++)
        sim.step(1 / 60, []);
      view.sync(sim.snapshot, 0.016);
      await view.scene.whenReadyAsync();
      view.scene.render();
      const materials = view.scene.materials.filter((m) =>
        /\/goal(?:-round)?\.png$/i.test(
          (m as StandardMaterial).diffuseTexture?.name ?? '',
        ),
      ) as StandardMaterial[];
      const green =
        materials.length > 0 &&
        materials.every((m) => m.diffuseColor.g > m.diffuseColor.r);
      results.push({
        name,
        minY: g.minY,
        y: landed.position.y,
        grounded: landed.grounded,
        goal: sim.snapshot.goalOwner,
        green,
      });
      phys.dispose();
      view.dispose();
      engine.dispose();
    }
    return results;
  });
  for (const r of results) {
    expect(r.y, JSON.stringify(r)).toBeGreaterThan(r.minY - 0.2);
    expect(r.grounded, JSON.stringify(r)).toBe(true);
    expect(r.goal, JSON.stringify(r)).toBe(1);
    expect(r.green, JSON.stringify(r)).toBe(true);
  }
});

test('the first Intermediate pipe carries a marble from its real inlet through the bent outlet', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level2.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-pipe-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-pipe-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const world = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level2.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const phys = await createHamsterballPhysics(view.scene, world, false);
    const results = [];
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      phys.teleportMarble(0, { x: 32.960281, y: -9.029016, z: -58.047308 });
      phys.setMarbleKinematic!(0, false);
      let inside = false,
        exited = false;
      for (let n = 0; n < Math.ceil(8 / dt); n++) {
        phys.step(dt);
        const p = phys.readMarble(0).position;
        inside ||= p.z < -62 && p.y < -10;
        exited ||= p.x > 35 && p.z < -70;
      }
      results.push({
        dt,
        inside,
        exited,
        position: phys.readMarble(0).position,
      });
    }
    phys.dispose();
    view.dispose();
    engine.dispose();
    return results;
  });
  for (const r of result) {
    expect(r.inside, JSON.stringify(r)).toBe(true);
    expect(r.exited, JSON.stringify(r)).toBe(true);
  }
});

test('the native Cascade mast casts its whole shadow without a second visible pole', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/LevelCascade.MESHWORLD',
      )
    ).ok(),
    'Requires local Hamsterball assets',
  );
  await page.route('**/hamsterball-base-shadow-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1100" height="850"></canvas>',
    }),
  );
  await page.goto('/hamsterball-base-shadow-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const source = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/LevelCascade.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const world = { ...source, spawn1P: { x: 20, y: 3, z: 2 } };
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const phys = await createHamsterballPhysics(view.scene, world, false);
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(4)!,
      phys,
      false,
    );
    sim.skipOpening();
    view.sync(sim.snapshot, 0.1);
    await view.scene.whenReadyAsync();
    const cam = view.scene.activeCamera! as FreeCamera;
    cam.position.set(30, 11, -10);
    cam.setTarget(cam.position.clone().set(20, 3, 2));
    const clone = view.scene.getMeshByName('hb-flag-pole-shadow-0')! as Mesh;
    if (!clone) throw new Error('Missing native mast shadow mesh');
    const bounds = clone.getBoundingInfo().boundingBox;
    const mastHeight = bounds.maximum.y - bounds.minimum.y;
    const duplicatedPole = Boolean(view.scene.getMeshByName('hb-flag-pole-0'));
    const map = view.scene
      .getLightByName('hb-sun')!
      .getShadowGenerator()!
      .getShadowMap()!;
    const capture = async () => {
      for (let i = 0; i < 5; i++) {
        view.scene.render();
        await view.scene.whenReadyAsync();
      }
      return new Uint8Array((await engine.readPixels(0, 0, 1100, 850))!.buffer);
    };
    map.renderList = [];
    const off = await capture();
    map.renderList = [clone];
    const on = await capture();
    let count = 0;
    for (let i = 0; i < off.length; i += 4)
      if (
        off[i]! + off[i + 1]! + off[i + 2]! - on[i]! - on[i + 1]! - on[i + 2]! >
        20
      )
        count++;
    const triangles = clone.getTotalIndices() / 3;
    phys.dispose();
    view.dispose();
    engine.dispose();
    return { triangles, count, mastHeight, duplicatedPole };
  });
  expect(result.triangles).toBeGreaterThan(0);
  expect(result.count).toBeGreaterThan(100);
  expect(result.mastHeight).toBeGreaterThan(2);
  expect(result.duplicatedPole).toBe(false);
});

test('tar patches accumulate, roll with the shell, persist off tar, and leave temporary floor marks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.route('**/tar-coating-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1000" height="800"></canvas>',
    }),
  );
  await page.goto('/tar-coating-test');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld } = (await import(
      '/src/remaster/hamsterball/parseMeshWorld.ts'.toString()
    )) as typeof ParserModule;
    const { parseNativeMesh } = (await import(
      '/src/remaster/hamsterball/parseNativeMesh.ts'.toString()
    )) as typeof NativeMeshModule;
    const { createHamsterballScene } = (await import(
      '/src/remaster/hamsterball/createHamsterballScene.ts'.toString()
    )) as typeof SceneModule;
    const { createHamsterballPhysics } = (await import(
      '/src/remaster/hamsterball/createHamsterballPhysics.ts'.toString()
    )) as typeof PhysicsModule;
    const { createHamsterballSimulation } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as typeof SimulationModule;
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const { createHamsterballTar } = (await import(
      '/src/remaster/hamsterball/hamsterballTar.ts'.toString()
    )) as typeof TarModule;
    const bytes = async (path: string) =>
      new Uint8Array(
        await (await fetch(`/__local-roms/hamsterball/${path}`)).arrayBuffer(),
      );
    const world = {
      ...parseMeshWorld(await bytes('Levels/Level3.MESHWORLD')),
      tarCoatingMesh: parseNativeMesh(await bytes('Meshes/Sphere+Tar.MESH')),
      tarBubbleMesh: parseNativeMesh(await bytes('Meshes/TarBubble.MESH')),
    };
    const engine = new Engine(document.querySelector('canvas')!, true, {
      preserveDrawingBuffer: true,
    });
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(3)!,
      physics,
      false,
    );
    sim.skipOpening();
    const base = sim.snapshot,
      player = base.players[0]!,
      pos = player.position;
    const rolls = createHamsterballTar(() => 0),
      stopped = { x: 0, y: 0, z: 0 };
    rolls.touch();
    rolls.touch();
    const snapshot = () => ({
      ...base,
      players: [
        {
          ...player,
          hamsterballSticky: false,
          hamsterballTarPatches: rolls.patches.map((p) => ({
            normal: { ...p.normal },
          })),
          hamsterballShellRotation: { ...rolls.rotation },
          hamsterballTarMarks: rolls.marks,
        },
      ],
    });
    const sync = () => {
      view.sync(snapshot(), 0);
      const cam = view.scene.activeCamera! as FreeCamera;
      cam.position.set(pos.x + 4, pos.y + 3, pos.z - 4);
      cam.setTarget(cam.position.clone().set(pos.x, pos.y + 0.4, pos.z));
    };
    sync();
    await view.scene.whenReadyAsync();
    const capture = async () => {
      for (let i = 0; i < 4; i++) {
        view.scene.render();
        await view.scene.whenReadyAsync();
      }
      return new Uint8Array((await engine.readPixels(0, 0, 1000, 800))!.buffer);
    };
    const enabled = () =>
      view.scene.transformNodes.filter(
        (n) => /-tar-patch-/.test(n.name) && n.isEnabled(),
      ).length;
    const count = enabled();
    const first = await capture();
    rolls.step(0.22, pos, { x: 2, y: 0, z: 0 }, false, 0.35);
    sync();
    const second = await capture();
    rolls.step(3, pos, stopped, true, 0.35);
    sync();
    const persisted = enabled();
    // Produce a native timed mark on the paving beside the marble.
    let printRandomCalls = 0;
    const prints = createHamsterballTar(() =>
      ++printRandomCalls <= 10 ? 0 : 0.999,
    );
    prints.touch();
    prints.step(
      0.011,
      { x: pos.x + 1.2, y: pos.y, z: pos.z - 1 },
      { x: 0.13, y: 0, z: 0 },
      true,
      0.35,
    );
    view.sync(
      {
        ...snapshot(),
        players: [{ ...snapshot().players[0]!, hamsterballTarMarks: [] }],
      },
      0,
    );
    sync();
    const off = await capture();
    rolls.marks.push(...prints.marks);
    sync();
    const on = await capture();
    const captureData = document.querySelector('canvas')!.toDataURL();
    const markCount = view.scene.transformNodes.filter(
      (m) => m.name.startsWith('hb-tar-mark-') && m.isEnabled(),
    ).length;
    rolls.step(4.5, pos, stopped, true, 0.35);
    sync();
    const expired = view.scene.transformNodes.filter(
      (m) => m.name.startsWith('hb-tar-mark-') && m.isEnabled(),
    ).length;
    let changed = 0,
      floorPixels = 0;
    for (let i = 0; i < first.length; i += 4) {
      if (
        Math.abs(first[i]! - second[i]!) +
          Math.abs(first[i + 1]! - second[i + 1]!) +
          Math.abs(first[i + 2]! - second[i + 2]!) >
        30
      )
        changed++;
      if (
        off[i]! + off[i + 1]! + off[i + 2]! - on[i]! - on[i + 1]! - on[i + 2]! >
        20
      )
        floorPixels++;
    }
    rolls.reset();
    sync();
    const cleared = enabled();
    physics.dispose();
    view.dispose();
    engine.dispose();
    return {
      captureData,
      count,
      persisted,
      changed,
      markCount,
      expired,
      floorPixels,
      cleared,
    };
  });
  expect(result.count).toBe(6);
  expect(result.persisted).toBe(6);
  expect(result.changed).toBeGreaterThan(20);
  expect(result.markCount).toBeGreaterThan(0);
  expect(result.floorPixels).toBeGreaterThan(5);
  expect(result.expired).toBe(0);
  expect(result.cleared).toBe(0);
  await page.evaluate((src) => {
    const img = document.createElement('img');
    img.src = src;
    document.body.replaceChildren(img);
  }, result.captureData);
  await page.screenshot({ path: '/tmp/chachaball-tar-regression.png' });
});
