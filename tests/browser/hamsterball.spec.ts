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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
    for (let i = 0; i < 360; i++) {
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
      // Await the full native101-update reconstruction, rather than a fixed4s budget.
      if (lives.includes('respawning') && p.life === 'active') break;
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
  test(`ChaChaBall campaign chains Up into Neon and Expert, then returns to title in ${mode}, preserving scores and time`, async ({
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
      const match = /\/Levels\/Level([12345]|Cascade|Up|Dark)\.MESHWORLD$/.exec(
        response.url(),
      );
      if (match && response.ok())
        levels.push(
          match[1] === 'Dark'
            ? 7
            : match[1] === 'Up'
              ? 6
              : match[1] === 'Cascade'
                ? 4
                : match[1] === '4'
                  ? 5
                  : match[1] === '5'
                    ? 8
                    : Number(match[1]),
        );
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
        const pad=axis=>Math.max(3,Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis])));
        const min=axis=>Math.min(...points.map(p=>p[axis]))-pad(axis);
        const max=axis=>Math.max(...points.map(p=>p[axis]))+pad(axis);
        const sim=createHamsterballSimulationForCampaignTest({...world,goalBounds:{minX:min('x'),maxX:max('x'),minY:min('y'),maxY:max('y'),minZ:min('z'),maxZ:max('z')}},...args);
        (window.campaignTimers??=[]).push(sim.snapshot.players.map(p=>p.remainingTime));
        return sim;
      }
    `;
        await route.fulfill({ response, body });
      },
    );
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
    await expect(page.locator('#banner-sub')).toContainText('Tower Race');
    const dizzyScore1 = Number(await page.locator('#hud-score').textContent());
    const dizzyScore2 = Number.parseInt(
      (await page.locator('#hud-score-p2').textContent())!,
      10,
    );
    // Dizzy must advance automatically into Tower too, preserving each player.
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 5',
      { timeout: 10000 },
    );
    await expect(page.locator('#hud-score')).toHaveText(String(dizzyScore1));
    if (mode === '2P')
      await expect(page.locator('#hud-score-p2')).toContainText(
        `${dizzyScore2} ·`,
      );
    await expect(page.locator('#btn-players')).toHaveText(`Mode: ${mode}`);
    await expect(page.locator('#level-select')).toHaveValue('hb-5');
    await expect(page.locator('#hud-level-label')).not.toContainText('APERÇU');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    expect(
      Number(await page.locator('#hud-score').textContent()),
    ).toBeGreaterThan(dizzyScore1);
    if (mode === '2P')
      expect(
        Number.parseInt(
          (await page.locator('#hud-score-p2').textContent())!,
          10,
        ),
      ).toBeGreaterThan(dizzyScore2);
    await expect(page.locator('#banner-sub')).toContainText('Up Race');
    const towerScore1 = await page.locator('#hud-score').textContent();
    const towerScore2 = Number.parseInt(
      (await page.locator('#hud-score-p2').textContent())!,
      10,
    );
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 6',
      { timeout: 10000 },
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-6');
    await expect(page.locator('#hud-score')).toHaveText(towerScore1!);
    if (mode === '2P')
      await expect(page.locator('#hud-score-p2')).toContainText(
        `${towerScore2} ·`,
      );
    await expect(page.locator('#btn-players')).toHaveText(`Mode: ${mode}`);
    await expect(page.locator('#hud-level-label')).not.toContainText('APERÇU');
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText('Neon Race');
    const upScore1 = await page.locator('#hud-score').textContent();
    const upScore2 = Number.parseInt(
      (await page.locator('#hud-score-p2').textContent())!,
      10,
    );
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 7',
      { timeout: 10000 },
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-7');
    await expect(page.locator('#btn-players')).toHaveText(`Mode: ${mode}`);
    await expect(page.locator('#hud-score')).toHaveText(upScore1!);
    if (mode === '2P')
      await expect(page.locator('#hud-score-p2')).toContainText(
        `${upScore2} ·`,
      );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText('Expert Race');
    const neonScore = await page.locator('#hud-score').textContent();
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 8',
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-8');
    await expect(page.locator('#hud-score')).toHaveText(neonScore!);
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('GOAL!');
    await expect(page.locator('#banner-sub')).toContainText(
      'All available ChaChaBall',
    );
    if (mode === '2P') await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('ATTRACT', {
      timeout: 10000,
    });

    const times = await page.evaluate(
      () =>
        (window as unknown as { campaignTimers: number[][] }).campaignTimers,
    );
    expect(times[0]).toEqual(mode === '1P' ? [65] : [65, 65]);
    expect(times[1]).toEqual(mode === '1P' ? [55] : [55, 55]);
    for (const t of times[2]!) expect(t).toBeGreaterThan(100);
    for (const t of times[3]!) expect(t).toBeGreaterThan(140);
    expect(times).toHaveLength(8);
    for (const t of times[6]!) expect(t).toBeGreaterThan(230);
    for (const t of times[5]!) expect(t).toBeGreaterThan(200);
    for (const t of times[4]!) expect(t).toBeGreaterThan(170);
    expect(levels).toEqual([1, 4, 2, 3, 5, 6, 7, 8]);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await page.getByLabel('ChaChaBall difficulty').selectOption('pipsqueak');
  await expect(
    page.locator('.hb-course-row').filter({ hasText: 'Dizzy Race' }),
  ).toContainText('50s');
  await page.reload();
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('#hud-timer')).toContainText('50');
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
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
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('.hb-course-name')).toHaveText([
    'Level 1 · Beginner Race',
    'Level 2 · Cascade Race',
    'Level 3 · Intermediate Race',
    'Level 4 · Dizzy Race',
    'Level 5 · Tower Race',
    'Level 6 · Up Race',
    'Level 7 · Neon Race',
    'Level 8 · Expert Race',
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

test('pipe openings preserve Cascade, Dizzy and the Tower windmill wall in real Havok', async ({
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
      ['Level4.MESHWORLD', 101.2927, -41.0163, -77.3103, 0.863, -0.505],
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
  expect(results).toHaveLength(6);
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
      ['Level4', 5],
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

test('the Tower vertical pipe carries a marble through its lower bend without player input', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level4.MESHWORLD',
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
          await fetch('/__local-roms/hamsterball/Levels/Level4.MESHWORLD')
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
      phys.teleportMarble(0, { x: 108.54237, y: -31.61862, z: -50.44142 });
      phys.setMarbleKinematic!(0, false);
      let inside = false,
        exited = false;
      for (let n = 0; n < Math.ceil(8 / dt); n++) {
        phys.step(dt);
        const p = phys.readMarble(0).position;
        inside ||= p.y < -38 && p.z > -53;
        exited ||= p.z < -55 && p.y < -41;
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
  for (const asset of [
    'Levels/Level3.MESHWORLD',
    'Meshes/Sphere+Tar.MESH',
    'Meshes/TarBubble.MESH',
  ])
    test.skip(
      !(await page.request.get(`/__local-roms/hamsterball/${asset}`)).ok(),
      'Requires local original tar assets',
    );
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

test('Tower catapult carries the native marble before launching with Havok', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level4-Catapult.MESHWORLD',
      )
    ).ok(),
    'Requires local Tower assets',
  );
  await page.route('**/hamsterball-catapult-regression', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/hamsterball-catapult-regression');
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
    const { HAMSTERBALL_TOWER_RACE } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const load = async (name: string) =>
      parseMeshWorld(
        new Uint8Array(
          await (
            await fetch(
              '/__local-roms/hamsterball/Levels/' + name + '.MESHWORLD',
            )
          ).arrayBuffer(),
        ),
      );
    const source = await load('Level4'),
      cup = await load('Level4-Catapult');
    const marker = source.markers.find((m) => m.name === 'Catapult')!;
    const prop = {
      origin: marker.position,
      motion: 'towerCatapult' as const,
      world: cup,
    };
    const world = {
      ...source,
      spawn1P: {
        x: marker.position.x,
        y: marker.position.y - 0.47,
        z: marker.position.z + 2.4,
      },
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
    const sim = createHamsterballSimulation(
      world,
      HAMSTERBALL_TOWER_RACE,
      physics,
      false,
      [0, 0],
      () => 0.5,
      [prop],
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const sounds: string[] = [];
    let launch = { x: 0, y: 0, z: 0 },
      heldY = 0,
      capturedY: number | undefined,
      heldDrift = 0,
      fired = false;
    for (let i = 0; i < 160; i++) {
      const snap = sim.step(0.011, []);
      for (const e of snap.events)
        if (e.type === 'hamsterballSfx') {
          sounds.push(e.sound);
          if (e.sound === 'DropInShort')
            capturedY = snap.players[0]!.position.y;
        }
      if (capturedY !== undefined && snap.hamsterballPropAngles?.[0] === 0) {
        heldY = snap.players[0]!.position.y;
        heldDrift = Math.max(heldDrift, Math.abs(heldY - capturedY));
      }
      if (snap.players[0]!.velocity.y > 20) {
        launch = { ...snap.players[0]!.velocity };
        fired = true;
      }
      view.sync(snap, 0.011);
      if (fired) break;
    }
    await view.scene.whenReadyAsync();
    view.scene.render();
    const angle = sim.snapshot.hamsterballPropAngles?.[0];
    const state = sim.snapshot.players[0]!.life;
    sim.reset();
    const resetAngle = sim.snapshot.hamsterballPropAngles?.[0];
    physics.dispose();
    view.dispose();
    engine.dispose();
    return {
      sounds,
      launch,
      heldY,
      heldDrift,
      fired,
      angle,
      resetAngle,
      state,
      originY: marker.position.y,
    };
  });
  expect(result.sounds.filter((s) => s === 'DropInShort')).toHaveLength(1);
  expect(result.sounds.filter((s) => s === 'Catapult')).toHaveLength(1);
  expect(result.heldDrift).toBeLessThan(0.01);
  expect(result.fired).toBe(true);
  expect(result.launch.y).toBeGreaterThan(26);
  expect(result.launch.z).toBeLessThan(-26);
  expect(result.angle).toBeCloseTo(-Math.PI / 4);
  expect(result.resetAngle).toBe(0);
  expect(result.state).toBe('active');
});

for (const mode of ['1P', '2P'] as const)
  test(`Tower is reachable from the ChaChaBall menu in ${mode}`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get('/__local-roms/hamsterball/Music/level5.wav')
      ).ok(),
      'Requires local Tower assets and prepared music',
    );
    const errors: string[] = [],
      failures: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('response', (r) => {
      if (r.url().includes('/__local-roms/hamsterball/') && r.status() >= 400)
        failures.push(r.url());
    });
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    const tower = page
      .locator('.hb-course-row')
      .filter({ hasText: 'Tower Race' });
    await expect(tower).not.toContainText('aperçu en cours');
    await expect(tower).toContainText('40s');
    const assets = [
      'Levels/Level4.MESHWORLD',
      'Levels/Level4-Catapult.MESHWORLD',
      'Music/level5.wav',
    ].map((name) =>
      page.waitForResponse((r) => r.url().endsWith(name) && r.ok()),
    );
    await tower.getByRole('button', { name: mode, exact: true }).click();
    await Promise.all(assets);
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 5 · TOWER RACE',
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-5');
    await expect(
      page.locator('#level-select option[value="hb-5"]'),
    ).not.toContainText('aperçu en cours');
    await page.keyboard.press('Space');
    await page.keyboard.press('t');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `/tmp/chachaball-tower-menu-${mode}.png` });
    await page.waitForLoadState('networkidle');
    expect(failures).toEqual([]);
    expect(errors).toEqual([]);
    // The toolbar must also load the same campaign course after leaving it.
    await page.locator('#level-select').selectOption('hb-1');
    await expect(page.locator('#hud-level-label')).toContainText(
      'BEGINNER RACE',
    );
    await page.locator('#level-select').selectOption('hb-5');
    await expect(page.locator('#hud-level-label')).toContainText('TOWER RACE');
  });
for (const mode of ['1P', '2P'] as const)
  test(`Up is reachable from the ChaChaBall menu in ${mode}`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get('/__local-roms/hamsterball/Music/level6.wav')
      ).ok(),
      'Requires local Up assets and prepared music',
    );
    const errors: string[] = [],
      failures: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('response', (r) => {
      if (r.url().includes('/__local-roms/hamsterball/') && r.status() >= 400)
        failures.push(r.url());
    });
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    const up = page.locator('.hb-course-row').filter({ hasText: 'Up Race' });
    await expect(up).not.toContainText('aperçu en cours');
    await expect(up).toContainText('35s');
    const assets = [
      'Levels/LevelUp.MESHWORLD',
      'Levels/LevelUp-SpeedCylinder.MESHWORLD',
      'Music/level6.wav',
    ].map((name) =>
      page.waitForResponse((r) => r.url().endsWith(name) && r.ok()),
    );
    await up.getByRole('button', { name: mode, exact: true }).click();
    await Promise.all(assets);
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 6 · UP RACE',
    );
    await expect(page.locator('#level-select')).toHaveValue('hb-6');
    await expect(
      page.locator('#level-select option[value="hb-6"]'),
    ).not.toContainText('aperçu en cours');
    await page.keyboard.press('Space');
    await page.keyboard.press('t');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `/tmp/chachaball-up-menu-${mode}.png` });
    await page.waitForLoadState('networkidle');
    expect(failures).toEqual([]);
    expect(errors).toEqual([]);
    // The toolbar must also load the same campaign course after leaving it.
    await page.locator('#level-select').selectOption('hb-1');
    await expect(page.locator('#hud-level-label')).toContainText(
      'BEGINNER RACE',
    );
    await page.locator('#level-select').selectOption('hb-6');
    await expect(page.locator('#hud-level-label')).toContainText('UP RACE');
  });

test('Tower original drawbridge, chains, trapdoor pair and windmill share real Havok poses', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level4-Drawbridge.MESHWORLD',
      )
    ).ok(),
    'Requires original Tower assets',
  );
  await page.route('**/tower-mechanism-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1200" height="900"></canvas>',
    }),
  );
  await page.goto('/tower-mechanism-regression');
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
    const { HAMSTERBALL_TOWER_RACE } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const load = async (name: string) =>
      new Uint8Array(
        await (await fetch('/__local-roms/hamsterball/' + name)).arrayBuffer(),
      );
    const source = parseMeshWorld(await load('Levels/Level4.MESHWORLD'));
    const world = {
      ...source,
      bridgeChainMesh: parseNativeMesh(await load('Meshes/YellowLink.MESH')),
    };
    const props: PhysicsModule.HamsterballMovingProp[] = [];
    for (const ref of HAMSTERBALL_TOWER_RACE.subMeshes ?? []) {
      const marker = world.markers.find(
        (m) => m.name.toUpperCase() === ref.markerName.toUpperCase(),
      )!;
      props.push({
        world: parseMeshWorld(await load('Levels/' + ref.meshWorldFile)),
        origin: {
          x: marker.position.x + (ref.offset?.x ?? 0),
          y: marker.position.y + (ref.offset?.y ?? 0),
          z: marker.position.z + (ref.offset?.z ?? 0),
        },
        motion: ref.motion!,
        yaw: 0,
      });
    }
    const bridgeRef = props.find((p) => p.motion === 'towerDrawbridge')!;
    const trigger = world.batches.find((b) => b.name === 'E:OPENSESAME')!,
      ids = trigger.indices.slice(0, 3);
    const center = [0, 1, 2].map(
      (a) => ids.reduce((sum, i) => sum + world.positions[i * 3 + a]!, 0) / 3,
    );
    const testWorld = {
      ...world,
      spawn2P: [
        {
          x: bridgeRef.origin.x + 0.8,
          y: bridgeRef.origin.y + 0.03,
          z: bridgeRef.origin.z,
        },
        { x: center[0]!, y: center[1]! - 0.675, z: center[2]! },
      ] as const,
    };
    const engine = new Engine(document.querySelector('canvas')!, true),
      view = createHamsterballScene(
        engine,
        testWorld,
        '/__local-roms/hamsterball/Textures/',
        props,
      );
    const physics = await createHamsterballPhysics(
      view.scene,
      testWorld,
      true,
      props,
    );
    const sim = createHamsterballSimulation(
      testWorld,
      { ...HAMSTERBALL_TOWER_RACE, difficulty: 'normal' },
      physics,
      true,
      [0, 0],
      () => 0,
      props,
    );
    const bridge = props.findIndex((p) => p.motion === 'towerDrawbridge'),
      trap = props.findIndex((p) => p.motion === 'towerTrapdoor'),
      reverse = props.findIndex((p) => p.motion === 'towerTrapdoorReverse'),
      wind = props.findIndex((p) => p.motion === 'towerWindmill');
    const bridgeOrigin = props[bridge]!.origin;
    sim.skipOpening();
    sim.setTimerFrozen(true);
    view.sync(sim.snapshot, 0);
    const initial = sim.snapshot.hamsterballPropAngles![bridge];
    // Player two crosses OPENSESAME while player one waits at the bridge.
    physics.setMarbleKinematic(0, true);
    const events: string[] = [];
    for (let i = 0; i < 24; i++) {
      const snap = sim.step(0.011, []);
      view.sync(snap, 0.011);
      for (const e of snap.events)
        if (e.type === 'hamsterballSfx') events.push(e.sound);
    }
    const lowered = sim.snapshot.hamsterballPropAngles![bridge];
    const bridgeNode = view.scene.getTransformNodeByName(`hb-prop-${bridge}`)!;
    const bridgeRotation = bridgeNode.rotation.asArray();
    const links = view.scene.meshes.filter(
      (m) =>
        m.name.startsWith('hb-tower-chain-') &&
        !m.name.includes('source') &&
        m.isEnabled(),
    );
    const chainEnds = links
      .filter((m) => m.name.includes(`-${bridge}-1-0-`))
      .map((m) => m.position.asArray());
    physics.setMarbleKinematic(0, false);
    physics.setMarbleVelocity?.(0, { x: 5, y: 0, z: 0 });
    let maxUp = 0,
      grounded = 0;
    for (let i = 0; i < 100; i++) {
      const snap = sim.step(0.011, [{ x: 1, z: 0, boost: false, agility: 1 }]);
      view.sync(snap, 0.011);
      maxUp = Math.max(maxUp, snap.players[0]!.velocity.y);
      grounded += Number(snap.players[0]!.grounded);
      if (snap.players[0]!.position.x > bridgeOrigin.x + 4) break;
    }
    const onBridge = { ...sim.snapshot.players[0]!.position };
    const trapOrigin = props[trap]!.origin;
    const trapSim = createHamsterballSimulation(
      {
        ...world,
        spawn1P: {
          x: trapOrigin.x,
          y: trapOrigin.y + 0.03,
          z: trapOrigin.z + 1.1875,
        },
      },
      { ...HAMSTERBALL_TOWER_RACE, difficulty: 'normal' },
      physics,
      false,
      [0, 0],
      () => 0,
      props,
    );
    trapSim.skipOpening();
    trapSim.setTimerFrozen(true);
    let maxTrap = 0,
      dropY = Infinity,
      paired = true;
    for (let i = 0; i < 80; i++) {
      const snap = trapSim.step(0.011, []);
      view.sync(snap, 0.011);
      maxTrap = Math.max(maxTrap, snap.hamsterballPropAngles![trap]!);
      paired &&=
        Math.abs(
          snap.hamsterballPropAngles![trap]! +
            snap.hamsterballPropAngles![reverse]!,
        ) < 1e-8;
      dropY = Math.min(dropY, snap.players[0]!.position.y);
      for (const e of snap.events)
        if (e.type === 'hamsterballSfx') events.push(e.sound);
    }
    const windAngle = trapSim.snapshot.hamsterballPropAngles![wind];
    trapSim.reset();
    view.sync(trapSim.snapshot, 0);
    const resetAngles = trapSim.snapshot.hamsterballPropAngles!;
    const maceIndices = props
      .map((p, index) => ({ p, index }))
      .filter(({ p }) => p.motion === 'towerMace');
    const firstMace = maceIndices[0]!.p.origin;
    const macePortal = world.batches.find((b) => b.name === 'E:MACETRIGGER')!;
    const portalX =
      macePortal.indices.reduce(
        (sum, id) => sum + world.positions[id * 3]!,
        0,
      ) / macePortal.indices.length;
    const portalZ = world.positions[macePortal.indices[0]! * 3 + 2]!;
    const maceWorld = {
      ...world,
      spawn2P: [
        { x: firstMace.x - 1.3, y: firstMace.y + 2, z: firstMace.z },
        { x: portalX, y: firstMace.y + 0.03, z: portalZ },
      ] as const,
    };
    const maceSim = createHamsterballSimulation(
      maceWorld,
      { ...HAMSTERBALL_TOWER_RACE, difficulty: 'normal' },
      physics,
      true,
      [0, 0],
      () => 0,
      props,
    );
    maceSim.skipOpening();
    maceSim.setTimerFrozen(true);
    physics.setMarbleKinematic(0, true);
    const maceEvents: string[] = [];
    for (let i = 0; i < 60; i++) {
      const snap = maceSim.step(0.011, []);
      view.sync(snap, 0.011);
      for (const e of snap.events) {
        if (e.type === 'shatter') maceEvents.push('shatter');
        if (e.type === 'hamsterballSfx') maceEvents.push(e.sound);
      }
    }
    const maceAngles = maceIndices.map(
      ({ index }) => maceSim.snapshot.hamsterballPropAngles![index],
    );
    const maceRotations = maceIndices.map(({ index }) =>
      view.scene.getTransformNodeByName(`hb-prop-${index}`)!.rotation.asArray(),
    );
    maceSim.reset();
    await view.scene.whenReadyAsync();
    const renderBridge = (angle: number) => {
      const angles = [...maceSim.snapshot.hamsterballPropAngles!];
      angles[bridge] = angle;
      view.sync({ ...maceSim.snapshot, hamsterballPropAngles: angles }, 0);
      const camera = view.scene.activeCamera as FreeCamera;
      camera.position.set(
        bridgeOrigin.x + 14,
        bridgeOrigin.y + 12,
        bridgeOrigin.z - 20,
      );
      camera.setTarget(
        camera.position
          .clone()
          .set(bridgeOrigin.x + 2, bridgeOrigin.y + 2, bridgeOrigin.z),
      );
      view.scene.render();
    };
    renderBridge(Math.PI / 2);
    Object.assign(window, {
      towerMechanismCapture: {
        renderBridge,
        dispose() {
          physics.dispose();
          view.dispose();
          engine.dispose();
        },
      },
    });
    return {
      maceAngles,
      maceRotations,
      maceEvents,
      initial,
      lowered,
      bridgeRotation,
      links: links.length,
      chainEnds,
      bridgeOrigin,
      onBridge,
      maxUp,
      grounded,
      maxTrap,
      dropY,
      trapY: trapOrigin.y,
      paired,
      windAngle,
      resetBridge: resetAngles[bridge],
      resetTrap: resetAngles[trap],
      events,
    };
  });
  await page.screenshot({ path: '/tmp/tower-drawbridge-raised.png' });
  await page.evaluate(() =>
    (
      window as unknown as {
        towerMechanismCapture: { renderBridge: (angle: number) => void };
      }
    ).towerMechanismCapture.renderBridge(0),
  );
  await page.screenshot({ path: '/tmp/tower-drawbridge-lowered.png' });
  await page.evaluate(() =>
    (
      window as unknown as { towerMechanismCapture: { dispose: () => void } }
    ).towerMechanismCapture.dispose(),
  );
  expect(result.maceEvents).toContain('shatter');
  expect(result.maceEvents.filter((e) => e === 'Clink')).toHaveLength(2);
  expect(result.maceAngles[0]).toBeCloseTo((10 * Math.PI) / 180);
  expect(result.maceAngles[1]).toBeGreaterThan(result.maceAngles[0]!);
  for (let i = 0; i < result.maceAngles.length; i++) {
    expect(result.maceRotations[i]![0]).toBe(0);
    expect(result.maceRotations[i]![2]).toBeCloseTo(result.maceAngles[i]!);
  }
  expect(result.initial).toBeCloseTo(Math.PI / 2);
  expect(result.lowered).toBe(0);
  expect(result.bridgeRotation).toEqual([0, 0, 0]);
  expect(result.events.filter((s) => s === 'BridgeSlam')).toHaveLength(1);
  expect(result.links).toBeGreaterThan(20);
  expect(result.chainEnds[0]![0]).toBeCloseTo(
    result.bridgeOrigin.x - 0.59566345,
  );
  expect(result.chainEnds[0]![1]).toBeCloseTo(
    result.bridgeOrigin.y + 6.0215893,
  );
  expect(result.onBridge.x).toBeGreaterThan(result.bridgeOrigin.x + 2);
  expect(result.onBridge.y).toBeCloseTo(result.bridgeOrigin.y, 1);
  expect(result.maxUp).toBeLessThan(1);
  expect(result.grounded).toBeGreaterThan(10);
  expect(result.maxTrap).toBeGreaterThan(0.1);
  expect(result.paired).toBe(true);
  expect(result.dropY).toBeLessThan(result.trapY - 1);
  expect(result.events).toContain('Trapdoor');
  expect(result.windAngle).toBeCloseTo((80 * Math.PI) / 180);
  expect(result.resetBridge).toBeCloseTo(Math.PI / 2);
  expect(result.resetTrap).toBe(0);
});

test('Tower native Chomper opens for BITE, resumes chewing, and turrets remain solid architecture', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get('/__local-roms/hamsterball/Meshes/Chomper.MESH')
    ).ok(),
    'Requires original Tower assets',
  );
  await page.route('**/tower-chomper-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1200" height="900"></canvas>',
    }),
  );
  await page.goto('/tower-chomper-regression');
  const result = await page.evaluate(async () => {
    const { Engine } = (await import(
      '/node_modules/.vite/deps/@babylonjs_core_Engines_engine.js'.toString()
    )) as typeof EngineModule;
    const { parseMeshWorld, mergeSubMeshWorld } = (await import(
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
    const { HAMSTERBALL_TOWER_RACE, matchesHamsterballMarker } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const load = async (name: string) =>
      new Uint8Array(
        await (await fetch('/__local-roms/hamsterball/' + name)).arrayBuffer(),
      );
    const source = parseMeshWorld(await load('Levels/Level4.MESHWORLD'));
    const turret = parseMeshWorld(await load('Levels/Level4-Turret.MESHWORLD'));
    const ref = HAMSTERBALL_TOWER_RACE.subMeshes!.find(
      (r) => r.markerName === 'TURRET',
    )!;
    const markers = source.markers.filter((m) =>
      matchesHamsterballMarker(m.name, ref),
    );
    let world = {
      ...source,
      chomperMesh: parseNativeMesh(await load('Meshes/Chomper.MESH')),
    };
    for (const marker of markers)
      world = mergeSubMeshWorld(world, turret, marker.position) as typeof world;
    const bite = world.batches.find((b) => b.name === 'E:BITE')!,
      ids = bite.indices;
    const x =
        ids.reduce((sum, id) => sum + world.positions[id * 3]!, 0) / ids.length,
      z =
        ids.reduce((sum, id) => sum + world.positions[id * 3 + 2]!, 0) /
        ids.length,
      y = world.positions[ids[0]! * 3 + 1]!;
    const testWorld = {
      ...world,
      spawn2P: [
        // Simulation applies its normal0.35 spawn lift. Rest on the BITE plane.
        { x: x - 5, y: y - 0.35, z },
        { x, y: y - 0.35, z },
      ] as const,
    };
    const origin = world.markers.find((m) => m.name === 'CHOMPER')!.position;
    const engine = new Engine(document.querySelector('canvas')!, true),
      view = createHamsterballScene(
        engine,
        testWorld,
        '/__local-roms/hamsterball/Textures/',
      );
    const physics = await createHamsterballPhysics(view.scene, testWorld, true);
    const sim = createHamsterballSimulation(
      testWorld,
      { ...HAMSTERBALL_TOWER_RACE, difficulty: 'normal' },
      physics,
      true,
      [0, 0],
      () => 0,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    physics.setMarbleKinematic(0, true);
    physics.setMarbleKinematic(1, true);
    const events: string[] = [];
    for (let i = 0; i < 40; i++) {
      const snap = sim.step(0.011, []);
      view.sync(snap, 0.011);
      for (const e of snap.events)
        if (e.type === 'hamsterballSfx') events.push(e.sound);
    }
    const open = sim.snapshot.hamsterballChomper!;
    const left = view.scene.getTransformNodeByName('hb-chomper-left')!,
      right = view.scene.getTransformNodeByName('hb-chomper-right')!;
    const jaw = view.scene.getMeshByName('hb-chomper-left-0')!;
    const openTransform = {
      left: left.position.asArray(),
      right: right.position.asArray(),
      yaw: right.rotation.y,
      roll: jaw.rotation.z,
      scale: jaw.scaling.asArray(),
    };
    const render = () => {
      const cam = view.scene.activeCamera as FreeCamera;
      cam.position.set(origin.x + 11, origin.y + 7, origin.z - 12);
      cam.setTarget(cam.position.clone().set(origin.x, origin.y + 1, origin.z));
      view.scene.render();
    };
    await view.scene.whenReadyAsync();
    render();
    physics.teleportMarble(1, { x: x + 6, y, z });
    for (let i = 0; i < 30; i++) {
      const snap = sim.step(0.011, []);
      view.sync(snap, 0.011);
      for (const e of snap.events)
        if (e.type === 'hamsterballSfx') events.push(e.sound);
    }
    const shut = sim.snapshot.hamsterballChomper!;
    // Reset the artificial held marble's airborne timer before the actual fall.
    sim.reset();
    sim.skipOpening();
    physics.setMarbleKinematic(0, true);
    physics.setMarbleKinematic(1, true);
    // Release the marble into the real mouth, rather than only leaving BITE sideways.
    physics.teleportMarble(1, { x, y, z });
    for (let i = 0; i < 40; i++) sim.step(0.011, []);
    physics.setMarbleKinematic(1, false);
    let fallChomp = false,
      closedOnFall = false,
      fallDepth = y;
    for (let i = 0; i < 80; i++) {
      const snap = sim.step(0.011, []);
      view.sync(snap, 0.011);
      fallDepth = Math.min(fallDepth, snap.players[1]!.position.y);
      fallChomp ||= snap.events.some(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Chomp',
      );
      closedOnFall ||= fallChomp && snap.hamsterballChomper!.angle === 0;
    }
    const fallDebug = {
      phase: sim.snapshot.phase,
      player: sim.snapshot.players[1],
      physics: physics.readMarble(1),
    };
    sim.reset();
    view.sync(sim.snapshot, 0);
    const reset = sim.snapshot.hamsterballChomper;
    const context = new AudioContext(),
      buffer = await context.decodeAudioData(
        await (
          await fetch('/__local-roms/hamsterball/Sounds/Chomp.ogg')
        ).arrayBuffer(),
      );
    const duration = buffer.duration;
    await context.close();
    render();
    Object.assign(window, {
      towerChomperCapture: {
        setPose(pose: { angle: number; height: number }) {
          view.sync({ ...sim.snapshot, hamsterballChomper: pose }, 0);
          render();
        },
        dispose() {
          physics.dispose();
          view.dispose();
          engine.dispose();
        },
      },
    });
    return {
      fallDebug,
      fallChomp,
      closedOnFall,
      fallDepth,
      bitePoint: { x, y, z },
      markers: markers.map((m) => m.name),
      addedVertices: (world.positions.length - source.positions.length) / 3,
      turretVertices: turret.positions.length / 3,
      open,
      shut,
      reset,
      events,
      origin,
      openTransform,
      duration,
    };
  });
  await page.screenshot({ path: '/tmp/tower-chomper-reset.png' });
  await page.evaluate(
    (pose) =>
      (
        window as unknown as {
          towerChomperCapture: {
            setPose: (pose: { angle: number; height: number }) => void;
          };
        }
      ).towerChomperCapture.setPose(pose),
    result.open,
  );
  await page.screenshot({ path: '/tmp/tower-chomper-open.png' });
  await page.evaluate(() =>
    (
      window as unknown as { towerChomperCapture: { dispose: () => void } }
    ).towerChomperCapture.dispose(),
  );
  expect(result.fallChomp).toBe(true);
  expect(result.closedOnFall).toBe(true);
  expect(result.fallDepth, JSON.stringify(result.fallDebug)).toBeLessThan(
    result.bitePoint.y - 2,
  );
  expect(result.markers).toHaveLength(7);
  expect(result.markers).not.toContain('XTURRET07');
  expect(result.addedVertices).toBe(result.turretVertices * 7);
  expect(result.open.angle).toBeCloseTo((-25 * Math.PI) / 180);
  expect(result.openTransform.left[1]).toBeCloseTo(
    result.origin.y - 0.5 + result.open.height,
  );
  expect(result.openTransform.right[0]).toBeCloseTo(result.origin.x - 0.875);
  expect(result.openTransform.yaw).toBe(Math.PI);
  expect(result.openTransform.roll).toBeCloseTo(result.open.angle);
  expect(result.openTransform.scale[0]).toBeCloseTo(1.15);
  expect(result.shut.angle).toBeCloseTo(0);
  expect(result.events.filter((e) => e === 'Chomp')).toHaveLength(1);
  expect(result.reset!.angle).toBeCloseTo(0);
  expect(result.reset!.height).toBe(0);
  expect(result.duration).toBeGreaterThan(0.05);
  // The native turret collision mesh is also checked in isolation, below.
  const collision = await page.evaluate(async () => {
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
    const turret = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch(
            '/__local-roms/hamsterball/Levels/Level4-Turret.MESHWORLD',
          )
        ).arrayBuffer(),
      ),
    );
    const world = { ...turret, spawn1P: { x: -6, y: 1, z: 0 } };
    const engine = new Engine(document.querySelector('canvas')!, true),
      view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
      );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    physics.teleportMarble(0, world.spawn1P);
    physics.setMarbleKinematic(0, false);
    physics.setMarbleVelocity?.(0, { x: 8, y: 0, z: 0 });
    let maxX = -6;
    for (let i = 0; i < 50; i++) {
      physics.step(0.011);
      maxX = Math.max(maxX, physics.readMarble(0).position.x);
    }
    const end = physics.readMarble(0);
    physics.dispose();
    view.dispose();
    engine.dispose();
    return { maxX, end };
  });
  expect(collision.maxX).toBeLessThan(-4.75);
  expect(collision.end.velocity.x).toBeLessThan(1);
});

test('Tower original score, trajectory and jump triggers work with real Havok', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level4.MESHWORLD',
      )
    ).ok(),
    'Requires Tower assets',
  );
  await page.route('**/tower-actions-regression', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas width="960" height="720"></canvas>',
    }),
  );
  await page.goto('/tower-actions-regression');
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
    const { HAMSTERBALL_TOWER_RACE } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const source = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level4.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const outputs = [];
    for (const name of ['E:ACTION', 'E:TRAJECTORY', 'E:JUMP']) {
      const batch = source.batches.find((b) => b.name.startsWith(name))!,
        ids = batch.indices;
      const center = [0, 1, 2].map(
        (a) =>
          ids.reduce((sum, id) => sum + source.positions[id * 3 + a]!, 0) /
          ids.length,
      );
      const world = {
        ...source,
        spawn1P: { x: center[0]!, y: center[1]! - 0.675 - 0.35, z: center[2]! },
      };
      const engine = new Engine(document.querySelector('canvas')!, true),
        view = createHamsterballScene(
          engine,
          world,
          '/__local-roms/hamsterball/Textures/',
        );
      const physics = await createHamsterballPhysics(view.scene, world, false);
      const sim = createHamsterballSimulation(
        world,
        { ...HAMSTERBALL_TOWER_RACE, difficulty: 'normal' },
        physics,
        false,
        [0, 0],
        () => 0,
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      const first = sim.step(0.011, []);
      view.sync(first, 0.011);
      const firstVelocity = { ...first.players[0]!.velocity },
        firstScore = first.players[0]!.score,
        points = first.players[0]!.scoreAward?.points;
      const sounds = first.events
        .filter((e) => e.type === 'hamsterballSfx')
        .map((e) => e.sound);
      for (let i = 0; i < 15; i++) sim.step(0.011, []);
      const finalScore = sim.snapshot.players[0]!.score;
      physics.dispose();
      view.dispose();
      engine.dispose();
      outputs.push({
        name,
        firstVelocity,
        firstScore,
        finalScore,
        points,
        sounds,
      });
    }
    return outputs;
  });
  expect(result[0]!.firstScore).toBe(5000);
  expect(result[0]!.points).toBe(5000);
  expect(result[0]!.finalScore).toBe(5000);
  expect(result[1]!.firstVelocity.x).toBeCloseTo((5 * 0.025) / 0.011);
  expect(result[1]!.firstVelocity.y).toBe(0);
  expect(result[1]!.firstVelocity.z).toBe(0);
  expect(result[2]!.sounds).toContain('Fwing');
  expect(result[2]!.firstVelocity.y).toBeLessThanOrEqual(0);
});
test('Tower secret persists separately from Dizzy and unlocks its own playable arena', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Secret-Unlock.MESHWORLD',
      )
    ).ok(),
    'Requires local secret assets',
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
            'function createHamsterballSimulationForTowerSecret(',
          ) +
          `\nexport function createHamsterballSimulation(world,...args){if(args[0].index===5){const marker=world.markers.find(m=>m.name==='SECRETUNLOCK');world={...world,spawn1P:marker.position};}return createHamsterballSimulationForTowerSecret(world,...args);}`,
      });
    },
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Tower Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('TOWER RACE');
  await page.keyboard.press('Space');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('chachaball.progress.v1') ?? '{}')
            .towerArenaUnlocked,
      ),
    )
    .toBe(true);
  await expect(page.locator('#banner-title')).toHaveText('ARENA UNLOCKED!');
  await expect(page.locator('#banner-sub')).toContainText(
    'Tower Arena unlocked',
  );
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('chachaball.progress.v1') ?? '{}')
          .dizzyArenaUnlocked,
    ),
  ).toBe(false);
  await page.reload();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeDisabled();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('chachaball.progress.v1') ?? '{}')
          .towerArenaUnlocked,
    ),
  ).toBe(true);
  await expect(page.locator('#btn-hb-tower-arena')).toBeEnabled();
  await expect(
    page.locator('#level-select option[value="hb-102"]'),
  ).toHaveCount(1);
  expect(errors).toEqual([]);
});

for (const mode of ['1P', '2P'] as const)
  test(`ChaChaBall ${mode} defeat returns to the basic title screen`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level4.MESHWORLD',
        )
      ).ok(),
      'Requires local Tower assets',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // Expire the real native timer instead of replacing the simulation result.
    await page.route(
      '**/src/remaster/hamsterball/createHamsterballSimulation.ts*',
      async (route) => {
        const response = await route.fetch();
        const body =
          (await response.text()).replace(
            'export function createHamsterballSimulation(',
            'function createHamsterballSimulationForDefeatTest(',
          ) +
          `
      export function createHamsterballSimulation(world, course, ...args) {
        return createHamsterballSimulationForDefeatTest(world, {...course,timerSeconds: 0.1}, ...args);
      }`;
        await route.fulfill({ response, body });
      },
    );
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: 'Tower Race' })
      .getByRole('button', { name: mode, exact: true })
      .click();
    await expect(page.locator('#hud-level-label')).toContainText(
      'CHACHABALL 5',
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('ATTRACT', {
      timeout: 15000,
    });
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Tower camera stays above Chomper during a real fall at ${hz} Hz, then follows respawn`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get('/__local-roms/hamsterball/Meshes/Chomper.MESH')
      ).ok(),
      'Requires local Tower assets',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/tower-mouth-camera', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas width="1200" height="900"></canvas>',
      }),
    );
    await page.goto('/tower-mouth-camera');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_TOWER_RACE } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const load = async (path: string) =>
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/' + path)
          ).arrayBuffer(),
        );
      const source = parseMeshWorld(await load('Levels/Level4.MESHWORLD'));
      const bite = source.batches.find((b) => b.name === 'E:BITE')!;
      const xs = bite.indices.map((i) => source.positions[i * 3]!),
        zs = bite.indices.map((i) => source.positions[i * 3 + 2]!);
      const x = (Math.min(...xs) + Math.max(...xs)) / 2,
        z = (Math.min(...zs) + Math.max(...zs)) / 2,
        y = source.positions[bite.indices[0]! * 3 + 1]!;
      const world = {
        ...source,
        spawn1P: { x, y: y - 0.35, z },
        chomperMesh: parseNativeMesh(await load('Meshes/Chomper.MESH')),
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
        HAMSTERBALL_TOWER_RACE,
        physics,
        false,
        [0, 0],
        () => 0.75,
      );
      view.sync(sim.snapshot, 0); // Opening resets the framing owner.
      sim.skipOpening();
      sim.setTimerFrozen(true);
      physics.setMarbleKinematic(0, true);
      for (let i = 0; i < hz; i++) view.sync(sim.snapshot, 1 / hz);
      await view.scene.whenReadyAsync();
      view.scene.render();
      const cam = view.scene.activeCamera as FreeCamera,
        initialCameraY = cam.position.y;
      physics.setMarbleKinematic(0, false);
      let minCameraY = initialCameraY,
        minBallY = y,
        chomp = false,
        closed = false;
      for (let n = 0; n < Math.ceil(hz * 1.1); n++) {
        const snap = sim.step(1 / hz, []);
        view.sync(snap, 1 / hz);
        if (snap.players[0]!.life === 'respawning') break;
        minCameraY = Math.min(minCameraY, cam.position.y);
        minBallY = Math.min(minBallY, snap.players[0]!.position.y);
        chomp ||= snap.events.some(
          (e) => e.type === 'hamsterballSfx' && e.sound === 'Chomp',
        );
        closed ||= chomp && snap.hamsterballChomper!.angle === 0;
        if (closed && minBallY < y - 3) break;
      }
      view.scene.render();
      Object.assign(window, {
        mouthCameraTest: {
          release() {
            const base = sim.snapshot,
              p = base.players[0]!;
            const show = (height: number, life: 'respawning' | 'active') => {
              const snap = {
                ...base,
                players: [
                  {
                    ...p,
                    life,
                    position: { x: x + 8, y: height, z },
                    velocity: { x: 0, y: 0, z: 0 },
                  },
                ],
              };
              for (let i = 0; i < hz; i++) view.sync(snap, 1 / hz);
            };
            show(y + 6, 'respawning');
            const respawnCameraY = cam.position.y;
            show(y - 12, 'active');
            const ordinaryFallCameraY = cam.position.y;
            physics.dispose();
            view.dispose();
            engine.dispose();
            return { respawnCameraY, ordinaryFallCameraY };
          },
        },
      });
      return { initialCameraY, minCameraY, minBallY, y, chomp, closed };
    }, hz);
    await page.screenshot({ path: `/tmp/tower-mouth-camera-${hz}.png` });
    const released = await page.evaluate(() =>
      (
        window as unknown as {
          mouthCameraTest: {
            release: () => {
              respawnCameraY: number;
              ordinaryFallCameraY: number;
            };
          };
        }
      ).mouthCameraTest.release(),
    );
    expect(result.minBallY, JSON.stringify(result)).toBeLessThan(result.y - 3);
    expect(result.minCameraY, JSON.stringify(result)).toBeGreaterThan(
      result.initialCameraY - 0.1,
    );
    expect(result.chomp).toBe(true);
    expect(result.closed).toBe(true);
    expect(released.respawnCameraY).toBeGreaterThan(result.initialCameraY + 5);
    expect(released.ordinaryFallCameraY).toBeLessThan(
      result.initialCameraY - 10,
    );
    expect(errors).toEqual([]);
  });

for (const player of [0, 1] as const)
  test(`Tower player${player + 1} visibly reconstructs after a late void fall`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level4.MESHWORLD',
        )
      ).ok(),
      'Requires original Tower',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/tower-void-respawn', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas width="1200" height="900"></canvas>',
      }),
    );
    await page.goto('/tower-void-respawn');
    const result = await page.evaluate(async (player) => {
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
      const { HAMSTERBALL_TOWER_RACE } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const world = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/Levels/Level4.MESHWORLD')
          ).arrayBuffer(),
        ),
      );
      const engine = new Engine(document.querySelector('canvas')!, true),
        view = createHamsterballScene(
          engine,
          world,
          '/__local-roms/hamsterball/Textures/',
        );
      const physics = await createHamsterballPhysics(
          view.scene,
          world,
          player === 1,
        ),
        sim = createHamsterballSimulation(
          world,
          HAMSTERBALL_TOWER_RACE,
          physics,
          player === 1,
        );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      physics.setMarbleKinematic(0, true);
      if (player === 1) physics.setMarbleKinematic(1, true);
      // Regression: the old reconstruction effect vanished after45global seconds.
      view.sync(sim.snapshot, 120);
      await view.scene.whenReadyAsync();
      view.scene.render();
      const home = sim.snapshot.players[player]!.lastSafe;
      physics.teleportMarble(player, {
        x: home.x,
        y: world.limitMinY - 3,
        z: home.z,
      });
      let snap = sim.step(0.011, []);
      view.sync(snap, 0.011);
      const deadLife = snap.players[player]!.life;
      let respawns = 0;
      for (let i = 0; i < 100; i++) {
        snap = sim.step(0.011, []);
        view.sync(snap, 0.011);
        respawns += snap.events.filter(
          (e) => e.type === 'respawn' && e.player === player + 1,
        ).length;
        if (snap.players[player]!.life === 'respawning') break;
      }
      const root = view.scene.getTransformNodeByName(
        `chachaball-${player + 1}`,
      )!;
      const initialScale = root.scaling.x;
      const scales: number[] = [];
      for (let i = 0; i < 50; i++) {
        snap = sim.step(0.011, []);
        view.sync(snap, 0.011);
        scales.push(root.scaling.x);
      }
      const fragments = view.scene.meshes.filter(
        (m) =>
          m.name.startsWith(`hb-respawn-${player + 1}-fragment-`) &&
          m.isEnabled(),
      ).length;
      const half = {
        life: snap.players[player]!.life,
        scale: root.scaling.x,
        visible: root.isEnabled(),
        fragments,
      };
      // Frame both players consistently for the visual check, even when P2 died.
      const cam = view.scene.activeCamera as FreeCamera,
        position = snap.players[player]!.position;
      cam.position.set(position.x + 12, position.y + 8, position.z - 10);
      cam.setTarget(
        cam.position.clone().set(position.x, position.y + 1, position.z),
      );
      view.scene.render();
      Object.assign(window, {
        voidRespawnTest: {
          finish() {
            for (let i = 0; i < 50; i++) {
              snap = sim.step(0.011, []);
              view.sync(snap, 0.011);
            }
            const hundred = {
              life: snap.players[player]!.life,
              scale: root.scaling.x,
            };
            snap = sim.step(0.011, []);
            view.sync(snap, 0.011);
            const complete = {
              life: snap.players[player]!.life,
              scale: root.scaling.x,
              fragments: view.scene.meshes.filter(
                (m) =>
                  m.name.startsWith(`hb-respawn-${player + 1}-fragment-`) &&
                  m.isEnabled(),
              ).length,
            };
            sim.reset();
            view.sync(sim.snapshot, 0);
            const resetScale = root.scaling.x;
            physics.dispose();
            view.dispose();
            engine.dispose();
            return { hundred, complete, resetScale };
          },
        },
      });
      return { deadLife, respawns, initialScale, scales, half };
    }, player);
    await page.screenshot({
      path: `/tmp/tower-void-respawn-p${player + 1}.png`,
    });
    const end = await page.evaluate(() =>
      (
        window as unknown as {
          voidRespawnTest: {
            finish: () => {
              hundred: { life: string; scale: number };
              complete: { life: string; scale: number; fragments: number };
              resetScale: number;
            };
          };
        }
      ).voidRespawnTest.finish(),
    );
    expect(result.deadLife).toBe('falling');
    expect(result.respawns).toBe(1);
    expect(result.initialScale).toBe(0);
    expect(result.half).toMatchObject({
      life: 'respawning',
      visible: true,
      fragments: 8,
    });
    expect(result.half.scale).toBeCloseTo(0.5);
    for (let i = 1; i < result.scales.length; i++)
      expect(result.scales[i]).toBeGreaterThan(result.scales[i - 1]!);
    expect(end.hundred.life).toBe('respawning');
    expect(end.hundred.scale).toBeCloseTo(1);
    expect(end.complete).toEqual({ life: 'active', scale: 1, fragments: 0 });
    expect(end.resetScale).toBe(1);
    expect(errors).toEqual([]);
  });

test('ChaChaBall races render independent vertical views, survive separation and restore solo after resize', async ({
  page,
}) => {
  const available = await page.request.get(
    '/__local-roms/hamsterball/Levels/Level1.MESHWORLD',
  );
  test.skip(!available.ok(), 'Requires local original assets');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/split-race-test', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas style="width:100vw;height:100vh"></canvas>',
    }),
  );
  await page.goto('/split-race-test');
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
    const world = parseMeshWorld(
      new Uint8Array(
        await (
          await fetch('/__local-roms/hamsterball/Levels/Level1.MESHWORLD')
        ).arrayBuffer(),
      ),
    );
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, true);
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(1)!,
      {
        ...physics,
        readMarble(index) {
          const state = physics.readMarble(0);
          return {
            ...state,
            position: {
              ...state.position,
              x: state.position.x + (index === 1 ? 200 : 0),
            },
            grounded: true,
            hasContact: true,
            velocity: { x: 0, y: 0, z: 0 },
            impactSpeed: 0,
          };
        },
      },
      true,
      [0, 0],
      () => 0.5,
    );
    view.sync(sim.snapshot, 0);
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const p = sim.snapshot.players[0]!.position;
    physics.setMarbleKinematic(0, true);
    physics.setMarbleKinematic(1, true);
    physics.setMarblePosition(1, { x: p.x + 200, y: p.y, z: p.z });
    for (let n = 0; n < 600; n++) view.sync(sim.step(0.011, []), 0.011);
    await view.scene.whenReadyAsync();
    view.scene.render();
    const cams = view.scene.activeCameras!;
    (cams[1]! as FreeCamera).setTarget(
      cams[1]!.position.add(cams[1]!.position.clone().set(10, 0, 0)),
    );
    const firstForward = cams[0]!.position.clone(),
      secondForward = firstForward.clone();
    view.getCameraForwardToRef(firstForward, 1);
    view.getCameraForwardToRef(secondForward, 2);
    const separated = {
      controls: [firstForward.asArray(), secondForward.asArray()],
      count: cams.length,
      widths: cams.map((c) => c.viewport.width),
      xs: cams.map((c) => c.position.x),
      alive: sim.snapshot.players.map((p) => p.life),
      catchUp: sim.snapshot.players.map((p) => p.catchUpTimer),
    };
    Object.assign(window, {
      splitRaceTest: {
        solo() {
          view.sync(
            {
              ...sim.snapshot,
              players: [sim.snapshot.players[0]!],
              twoPlayers: false,
            },
            1,
          );
          engine.resize();
          view.scene.render();
          return {
            width: view.scene.activeCameras![0]!.viewport.width,
            count: view.scene.activeCameras!.length,
          };
        },
        resize() {
          engine.resize();
          view.scene.render();
          return cams.map((c) => engine.getAspectRatio(c));
        },
        dispose() {
          physics.dispose();
          view.dispose();
          engine.dispose();
        },
      },
    });
    view.sync(
      {
        ...sim.snapshot,
        players: sim.snapshot.players.map((player, index) => ({
          ...player,
          position: {
            ...world.spawn2P[index]!,
            y: world.spawn2P[index]!.y + 0.35,
          },
        })),
      },
      1,
    );
    view.scene.render();
    return separated;
  });
  expect(result.controls[1]![0]).toBeCloseTo(1);
  expect(result.controls[1]![2]).toBeCloseTo(0);
  expect(result.controls[0]).not.toEqual(result.controls[1]);
  expect(result.count).toBe(2);
  expect(result.widths).toEqual([0.5, 0.5]);
  expect(result.xs[1]! - result.xs[0]!).toBeCloseTo(200, 1);
  expect(result.alive).toEqual(['active', 'active']);
  expect(result.catchUp).toEqual([0, 0]);
  await page.screenshot({ path: '/tmp/chachaball-split-screen.png' });
  await page.setViewportSize({ width: 800, height: 900 });
  const ratios = await page.evaluate(() =>
    (
      window as unknown as { splitRaceTest: { resize(): number[] } }
    ).splitRaceTest.resize(),
  );
  expect(ratios[0]).toBeCloseTo(400 / 900, 1);
  expect(ratios[1]).toBeCloseTo(ratios[0]!, 5);
  expect(
    await page.evaluate(() =>
      (
        window as unknown as {
          splitRaceTest: { solo(): { width: number; count: number } };
        }
      ).splitRaceTest.solo(),
    ),
  ).toEqual({ width: 1, count: 1 });
  await page.evaluate(() =>
    (
      window as unknown as { splitRaceTest: { dispose(): void } }
    ).splitRaceTest.dispose(),
  );
  expect(errors).toEqual([]);
});

test('Tower Arena unlocks separately and runs its native maces,20-unit catapult and descending respawn', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Tower.MESHWORLD',
      )
    ).ok(),
    'Requires local Tower Arena',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [file, exportName, capture] of [
    [
      'createHamsterballSimulation',
      'createHamsterballSimulation',
      'window.towerArenaTest={sim:value,world:args[0],physics:args[2],props:args[6]}',
    ],
    [
      'createHamsterballScene',
      'createHamsterballScene',
      'window.towerArenaView=value',
    ],
  ])
    await page.route(
      `**/src/remaster/hamsterball/${file}.ts*`,
      async (route) => {
        const response = await route.fetch();
        const body =
          (await response.text()).replace(
            `export function ${exportName}(`,
            `function ${exportName}Actual(`,
          ) +
          `\nexport function ${exportName}(...args){const value=${exportName}Actual(...args);${capture};return value;}`;
        await route.fulfill({ response, body });
      },
    );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-tower-arena')).toBeDisabled();
  await page.evaluate(() =>
    localStorage.setItem(
      'chachaball.progress.v1',
      JSON.stringify({
        version: 1,
        difficulty: 'normal',
        dizzyArenaUnlocked: false,
        towerArenaUnlocked: true,
      }),
    ),
  );
  await page.reload();
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeDisabled();
  await page.locator('#btn-hb-tower-arena').click();
  await expect(page.locator('#hud-level-label')).toContainText('TOWER ARENA');
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  const result = await page.evaluate(() => {
    const harness = window as unknown as {
      towerArenaTest: {
        sim: ReturnType<typeof SimulationModule.createHamsterballSimulation>;
        world: ParserModule.ParsedMeshWorld;
        physics: Awaited<
          ReturnType<typeof PhysicsModule.createHamsterballPhysics>
        >;
        props: NonNullable<
          Parameters<typeof SceneModule.createHamsterballScene>[3]
        >;
      };
      towerArenaView: ReturnType<typeof SceneModule.createHamsterballScene>;
    };
    const { sim, world, physics, props } = harness.towerArenaTest,
      view = harness.towerArenaView;
    const initial = [...sim.snapshot.hamsterballPropAngles!];
    sim.skipOpening();
    sim.setTimerFrozen(true);
    for (let n = 0; n < 60; n++) sim.step(0.011, []);
    const changed = sim.snapshot.hamsterballPropAngles!.slice(0, 4);
    const cup = props.find((p) => p.motion === 'towerCatapult')!;
    physics.teleportMarble(0, {
      x: cup.origin.x,
      y: cup.origin.y - 0.47,
      z: cup.origin.z + 2.4,
    });
    const sounds: string[] = [];
    let launch = { x: 0, y: 0, z: 0 };
    for (let n = 0; n < 180; n++) {
      const snap = sim.step(0.011, []);
      for (const event of snap.events)
        if (event.type === 'hamsterballSfx') sounds.push(event.sound);
      if (snap.players[0]!.velocity.y > 30) {
        launch = { ...snap.players[0]!.velocity };
        break;
      }
    }
    sim.reset();
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const mace = props.find((p) => p.motion === 'towerMace')!,
      breaker = mace.world.markers.find((m) => m.name === 'BREAKER')!.position,
      yaw = mace.yaw ?? 0;
    physics.setMarbleKinematic(0, true);
    physics.teleportMarble(0, {
      x: mace.origin.x + Math.cos(yaw) * breaker.x + Math.sin(yaw) * breaker.z,
      y: mace.origin.y + breaker.y - 0.35,
      z: mace.origin.z - Math.sin(yaw) * breaker.x + Math.cos(yaw) * breaker.z,
    });
    for (let n = 0; n < 53; n++) sim.step(0.011, []);
    const impactLife = sim.snapshot.players[0]!.life;
    sim.reset();
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const reset = [...sim.snapshot.hamsterballPropAngles!];
    physics.teleportMarble(0, { x: 30, y: world.limitMinY - 10, z: 0 });
    let highest = -Infinity,
      lowest = Infinity,
      released = false;
    for (let n = 0; n < 400; n++) {
      const snap = sim.step(0.011, []),
        lift = snap.hamsterballArenaLifts?.find((l) => l.player === 1);
      if (lift) {
        highest = Math.max(highest, lift.y);
        lowest = Math.min(lowest, lift.y);
      }
      if (Number.isFinite(highest) && snap.players[0]!.life === 'active') {
        released = true;
        break;
      }
    }
    view.sync(sim.snapshot, 0.016);
    const score = sim.snapshot.players[1]!.score;
    sim.reset();
    view.sync(sim.snapshot, 0.016);
    return {
      impactLife,
      initial,
      changed,
      reset,
      launch,
      sounds,
      highest,
      lowest,
      released,
      score,
      props: props.map((p) => p.motion),
      turrets: world.markers.filter((m) => m.name.startsWith('TURRET')).length,
      platforms: world.markers.filter((m) => m.name === 'PLATFORM').length,
      views: view.scene.activeCameras!.length,
      platformTexture: world.arenaSpawnMesh!.batches.flatMap(
        (b) => b.material.textures,
      ),
    };
  });
  expect(
    result.initial.slice(0, 4).map((v) => Math.round((v * 180) / Math.PI)),
  ).toEqual([90, 10, 90, 90]);
  expect(result.changed[0]).toBeLessThan(result.initial[0]!);
  expect(result.changed[1]).toBeGreaterThan(result.initial[1]!);
  expect(result.impactLife).toBe('shattered');
  expect(result.reset).toEqual(result.initial);
  expect(result.launch.y).toBeGreaterThan(31);
  expect(result.launch.y).toBeLessThan(33);
  expect(result.launch.z).toBeLessThan(-31);
  expect(result.sounds.filter((s) => s === 'DropInShort')).toHaveLength(1);
  expect(result.sounds.filter((s) => s === 'Catapult')).toHaveLength(1);
  expect(result.highest).toBeGreaterThan(20);
  expect(result.lowest).toBeLessThan(3);
  expect(result.released).toBe(true);
  expect(result.score).toBe(1);
  expect(result.props.filter((p) => p === 'towerMace')).toHaveLength(4);
  expect(result.turrets).toBe(5);
  expect(result.platforms).toBe(4);
  expect(result.views).toBe(1);
  expect(result.platformTexture).toContain('YelllowChecker.png');
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('RUMBLE');
  await page.keyboard.press('s');
  await page.screenshot({ path: '/tmp/tower-arena-native.png' });
  expect(errors).toEqual([]);
});

for (const hz of [30, 60, 120])
  test(`Up Race native lifters carry independent passengers without launching them at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp-Lifter.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-lifter-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-lifter-test');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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
      const source = await load('LevelUp'),
        model = await load('LevelUp-Lifter');
      const props = source.markers
        .filter((m) => m.name.startsWith('LIFTER'))
        .map((m) => ({
          origin: m.position,
          motion: 'upLifter' as const,
          world: model,
          lifterTravelSource: Number.parseInt(m.name.slice(6), 10) || 0,
        }));
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: props[0]!.origin,
        spawn2P: [props[0]!.origin, props[1]!.origin] as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true),
        view = createHamsterballScene(
          engine,
          world,
          '/__local-roms/hamsterball/Textures/',
          props,
        );
      const physics = await createHamsterballPhysics(
          view.scene,
          world,
          true,
          props,
        ),
        sim = createHamsterballSimulation(
          world,
          HAMSTERBALL_UP_RACE,
          physics,
          true,
          [0, 0],
          () => 0.5,
          props,
        );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      let maxRiseVelocity = 0,
        maxError = 0,
        minHeight = Infinity,
        maxHeight = -Infinity;
      const lives = new Set<string>(),
        sounds: string[] = [];
      for (let n = 0; n < Math.ceil(hz * 7.5); n++) {
        const snap = sim.step(1 / hz, []);
        view.sync(snap, 1 / hz);
        for (let p = 0; p < 2; p++) {
          const player = snap.players[p]!;
          lives.add(player.life);
          maxRiseVelocity = Math.max(maxRiseVelocity, player.velocity.y);
          if (n > hz / 2)
            maxError = Math.max(
              maxError,
              Math.abs(
                player.position.y -
                  props[p]!.origin.y -
                  snap.hamsterballPropHeights![p]!,
              ),
            );
        }
        minHeight = Math.min(minHeight, snap.hamsterballPropHeights![0]!);
        maxHeight = Math.max(maxHeight, snap.hamsterballPropHeights![0]!);
        for (const event of snap.events)
          if (event.type === 'hamsterballSfx') sounds.push(event.sound);
      }
      await view.scene.whenReadyAsync();
      view.scene.render();
      const renderHeights = props.map(
        (p, i) =>
          view.scene.getTransformNodeByName(`hb-prop-${i}`)!.position.y -
          p.origin.y,
      );
      const collisionHeights = props.map(
        (p, i) =>
          view.scene.getMeshByName(`hb-moving-prop-col-${i}`)!.position.y -
          p.origin.y,
      );
      const heights = [...sim.snapshot.hamsterballPropHeights!];
      const opening = () => {
        sim.reset();
        view.sync(sim.snapshot, 1 / hz);
      };
      Object.assign(window, {
        upLifterTest: {
          reset() {
            opening();
            sim.skipOpening();
            view.sync(sim.step(1 / hz, []), 1 / hz);
            view.scene.render();
            return {
              heights: sim.snapshot.hamsterballPropHeights,
              render: props.map(
                (p, i) =>
                  view.scene.getTransformNodeByName(`hb-prop-${i}`)!.position
                    .y - p.origin.y,
              ),
              collision: props.map(
                (p, i) =>
                  view.scene.getMeshByName(`hb-moving-prop-col-${i}`)!.position
                    .y - p.origin.y,
              ),
            };
          },
          dispose() {
            physics.dispose();
            view.dispose();
            engine.dispose();
          },
        },
      });
      return {
        maxRiseVelocity,
        maxError,
        minHeight,
        maxHeight,
        lives: [...lives],
        sounds,
        renderHeights,
        collisionHeights,
        heights,
      };
    }, hz);
    expect(result.lives).toEqual(['active']);
    expect(result.maxRiseVelocity).toBeLessThan(1);
    expect(result.maxError).toBeLessThan(0.08);
    expect(result.minHeight).toBe(0);
    expect(result.maxHeight).toBe(5.625);
    for (let i = 0; i < 3; i++) {
      expect(result.renderHeights[i]).toBeCloseTo(result.heights[i]!, 5);
      expect(result.collisionHeights[i]).toBeCloseTo(result.heights[i]!, 5);
    }
    expect(result.sounds).toContain('GearClank');
    expect(result.sounds).toContain('BridgeSlam');
    if (hz === 60)
      await page.screenshot({ path: '/tmp/up-race-native-lifters.png' });
    const reset = await page.evaluate(() =>
      (
        window as unknown as {
          upLifterTest: {
            reset(): {
              heights: number[];
              render: number[];
              collision: number[];
            };
          };
        }
      ).upLifterTest.reset(),
    );
    expect(reset).toEqual({
      heights: [0, 0, 0],
      render: [0, 0, 0],
      collision: [0, 0, 0],
    });
    await page.evaluate(() =>
      (
        window as unknown as { upLifterTest: { dispose(): void } }
      ).upLifterTest.dispose(),
    );
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Up Race native time button presses once and credits five seconds at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp-Button.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-button-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-button-test');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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
      const source = await load('LevelUp'),
        model = await load('LevelUp-Button');
      const origin = source.markers.find(
        (m) => m.name === 'TIMEBUTTON',
      )!.position;
      const props = [{ world: model, origin, motion: 'upTimeButton' as const }];
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: { ...origin, y: origin.y + 1.5 },
      };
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
        HAMSTERBALL_UP_RACE,
        physics,
        false,
        [0, 0],
        () => 0.5,
        props,
      );
      sim.skipOpening();
      let soundCount = 0,
        sawNotice = false,
        firstPress = -1;
      for (let n = 0; n < hz * 4; n++) {
        const snap = sim.step(1 / hz, []);
        view.sync(snap, 1 / hz);
        sawNotice ||= snap.players[0]!.timeBonusTimer > 0;
        for (const e of snap.events)
          if (e.type === 'hamsterballSfx' && e.sound === 'buzzbonus') {
            soundCount++;
            firstPress = n / hz;
          }
        if (n === hz) {
          await view.scene.whenReadyAsync();
          view.scene.render();
        }
      }
      const before = {
        soundCount,
        sawNotice,
        firstPress,
        time: sim.snapshot.players[0]!.remainingTime,
        pose: sim.snapshot.hamsterballPropHeights,
        render:
          view.scene.getTransformNodeByName('hb-prop-0')!.position.y - origin.y,
        collision:
          view.scene.getMeshByName('hb-moving-prop-col-0')!.position.y -
          origin.y,
        ringCount: source.batches.filter((b) => b.name.startsWith('T:BULLSEYE'))
          .length,
      };
      Object.assign(window, {
        upButtonTest: {
          dispose() {
            physics.dispose();
            view.dispose();
            engine.dispose();
          },
        },
      });
      sim.reset();
      view.sync(sim.snapshot, 0);
      sim.skipOpening();
      sim.step(0.001, []);
      return {
        ...before,
        resetPose: sim.snapshot.hamsterballPropHeights,
        resetRender:
          view.scene.getTransformNodeByName('hb-prop-0')!.position.y - origin.y,
        resetCollision:
          view.scene.getMeshByName('hb-moving-prop-col-0')!.position.y -
          origin.y,
      };
    }, hz);
    expect(result.soundCount).toBe(1);
    expect(result.sawNotice).toBe(true);
    expect(result.firstPress).toBeLessThan(1);
    expect(result.time).toBeCloseTo(31.37, 2);
    expect(result.pose).toEqual([-0.5]);
    expect(result.render).toBeCloseTo(-0.5, 5);
    expect(result.collision).toBeCloseTo(-0.5, 5);
    expect(result.ringCount).toBeGreaterThanOrEqual(2);
    expect(result.resetPose).toEqual([0]);
    expect(result.resetRender).toBeCloseTo(0, 5);
    expect(result.resetCollision).toBeCloseTo(0, 5);
    if (hz === 60)
      await page.screenshot({ path: '/tmp/up-race-native-time-button.png' });
    await page.evaluate(() =>
      (
        window as unknown as { upButtonTest: { dispose(): void } }
      ).upButtonTest.dispose(),
    );
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Up Race native cylinders spin and launch independent players at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp-SpeedCylinder.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-cylinder-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-cylinder-test');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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
      const source = await load('LevelUp'),
        model = await load('LevelUp-SpeedCylinder');
      const props = source.markers
        .filter((m) => m.name.startsWith('SPEEDCYLINDER'))
        .map((m) => {
          const heading = Math.trunc(360 - Math.fround(m.rotation.y));
          return {
            world: model,
            origin: m.position,
            motion: 'upSpeedCylinder' as const,
            yaw: (heading * Math.PI) / 180,
            cylinderHeadingDegrees: heading,
          };
        });
      const spawns = props.map((p) => ({
        x: p.origin.x + Math.cos(p.yaw) * 1.7,
        y: p.origin.y + 1,
        z: p.origin.z - Math.sin(p.yaw) * 1.7,
      }));
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawns[0]!,
        spawn2P: [spawns[0]!, spawns[1]!] as const,
      };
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
        true,
        props,
      );
      let frame = 0;
      const launches: Array<{
        player: number;
        time: number;
        velocity: { x: number; y: number; z: number };
        position: { x: number; y: number; z: number };
      }> = [];
      const backend = {
        ...physics,
        setMarbleVelocity(
          index: 0 | 1,
          v: { x: number; y: number; z: number },
        ) {
          if (Math.hypot(v.x, v.z) > 140)
            launches.push({
              player: index,
              time: frame / hz,
              velocity: { ...v },
              position: { ...physics.readMarble(index).position },
            });
          physics.setMarbleVelocity?.(index, v);
        },
      };
      const sim = createHamsterballSimulation(
        world,
        HAMSTERBALL_UP_RACE,
        backend,
        true,
        [0, 0],
        () => 0.5,
        props,
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      const sounds: string[] = [],
        paths: Array<
          Array<{ time: number; x: number; y: number; z: number; life: string }>
        > = [[], []];
      const received = [false, false];
      let shellMoved = false;
      for (; frame < hz * 3.75; frame++) {
        const snap = sim.step(1 / hz, []);
        view.sync(snap, 1 / hz);
        snap.players.forEach((p, i) => {
          if (
            frame / hz > 2.8 &&
            p.life === 'active' &&
            p.grounded &&
            Math.abs(p.position.y - (i === 0 ? -52.33 : -73.47)) < 0.3
          )
            received[i] = true;
        });
        for (const e of snap.events)
          if (e.type === 'hamsterballSfx') sounds.push(e.sound);
        if (frame === hz) {
          shellMoved = snap.players.some(
            (p) =>
              Math.abs(p.hamsterballShellRotation!.x) +
                Math.abs(p.hamsterballShellRotation!.z) >
              0.1,
          );
          await view.scene.whenReadyAsync();
          view.scene.render();
        }
        if (frame % Math.max(1, Math.round(hz / 10)) === 0)
          snap.players.forEach((p, i) =>
            paths[i]!.push({ time: frame / hz, ...p.position, life: p.life }),
          );
      }
      const angles = sim.snapshot.hamsterballPropAngles!;
      const renderAngles = props.map(
        (_, i) => view.scene.getTransformNodeByName(`hb-prop-${i}`)!.rotation.x,
      );
      const colliderAngles = props.map(
        (_, i) =>
          view.scene
            .getMeshByName(`hb-moving-prop-col-${i}`)!
            .rotationQuaternion!.toEulerAngles().x,
      );
      Object.assign(window, {
        upCylinderTest: {
          dispose() {
            physics.dispose();
            view.dispose();
            engine.dispose();
          },
        },
      });
      const landings = sim.snapshot.players.map((p) => ({
        grounded: p.grounded,
        y: p.position.y,
        life: p.life,
      }));
      sim.reset();
      view.sync(sim.snapshot, 0);
      return {
        launches,
        landings,
        received,
        sounds,
        shellMoved,
        paths,
        angles,
        renderAngles,
        colliderAngles,
        reset: sim.snapshot.hamsterballPropAngles,
        views: view.scene.activeCameras?.length,
      };
    }, hz);
    await test.info().attach('cylinder-trajectories', {
      body: JSON.stringify({ hz, ...result }),
      contentType: 'application/json',
    });
    expect(result.launches, JSON.stringify(result)).toHaveLength(2);
    expect(result.sounds.filter((s) => s === 'SpeedCylinder')).toHaveLength(2);
    expect(result.sounds.filter((s) => s === 'explode')).toHaveLength(2);
    expect(result.shellMoved).toBe(true);
    expect(result.views).toBe(2);
    for (let i = 0; i < 2; i++) {
      expect(result.renderAngles[i]).toBeCloseTo(result.angles[i]!, 5);
      expect(result.colliderAngles[i]).toBeCloseTo(0, 5);
      expect(result.launches[i]!.velocity.y).toBe(0);
      expect(result.launches[i]!.time).toBeGreaterThan(1.936);
      expect(result.launches[i]!.time).toBeLessThan(2.5);
    }
    for (const launch of result.launches) {
      const flight = result.paths[launch.player]!.filter(
        (p) => p.time > launch.time,
      );
      expect(flight.every((p) => p.life === 'active')).toBe(true);
      expect(
        Math.max(...flight.map((p) => p.y)) - launch.position.y,
      ).toBeGreaterThan(12);
      if (launch.velocity.x < 0) {
        expect(Math.min(...flight.map((p) => p.x))).toBeLessThan(
          launch.position.x - 20,
        );
        expect(
          Math.max(...flight.map((p) => Math.abs(p.z - launch.position.z))),
        ).toBeLessThan(0.3);
      } else {
        expect(Math.max(...flight.map((p) => p.z))).toBeGreaterThan(
          launch.position.z + 8,
        );
        expect(
          Math.max(
            ...flight
              .filter((p) => p.time < launch.time + 0.6)
              .map((p) => Math.abs(p.x - launch.position.x)),
          ),
        ).toBeLessThan(0.3);
      }
    }
    expect(result.received).toEqual([true, true]);
    expect(result.reset).toEqual([0, 0]);
    if (hz === 60)
      await page.screenshot({ path: '/tmp/up-race-native-cylinders.png' });
    await page.evaluate(() =>
      (
        window as unknown as { upCylinderTest: { dispose(): void } }
      ).upCylinderTest.dispose(),
    );
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Up Race native vacuums carry both players to their outlets and restore collision size at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-vacuum-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-vacuum-test');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const source = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD')
          ).arrayBuffer(),
        ),
      );
      const entries = source.markers.filter((m) => m.name.startsWith('VAC-IN'));
      const outlets = entries.map(
        (m) =>
          source.markers.find((o) => o.name === `VAC-OUT${m.name.slice(6)}`)!
            .position,
      );
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: entries[0]!.position,
        spawn2P: [entries[0]!.position, entries[1]!.position] as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true),
        view = createHamsterballScene(
          engine,
          world,
          '/__local-roms/hamsterball/Textures/',
        );
      const physics = await createHamsterballPhysics(view.scene, world, true);
      let frame = 0;
      const sizes: Array<{ player: number; small: boolean; time: number }> = [];
      const backend = {
        ...physics,
        setHamsterballMarbleSmall(index: 0 | 1, small: boolean) {
          sizes.push({ player: index, small, time: frame / hz });
          physics.setHamsterballMarbleSmall?.(index, small);
        },
      };
      const sim = createHamsterballSimulation(
        world,
        HAMSTERBALL_UP_RACE,
        backend,
        true,
        [0, 0],
        () => 0.5,
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      const shaken = [false, false];
      const sounds: string[] = [],
        hidden = [false, false],
        wasHidden = [false, false],
        hiddenRoots = [false, false];
      const exits: Array<{
        player: number;
        time: number;
        position: { x: number; y: number; z: number };
        life: string;
      }> = [];
      for (; frame < hz * 2.5; frame++) {
        const snap = sim.step(1 / hz, []);
        view.sync(snap, 1 / hz);
        for (const e of snap.events)
          if (e.type === 'hamsterballSfx') sounds.push(e.sound);
        snap.players.forEach((p, i) => {
          hidden[i] ||= p.pipeHidden;
          if (p.suctionVacuumIndex !== undefined && !p.pipeHidden)
            shaken[i] ||=
              Math.abs(
                view.scene.getTransformNodeByName(
                  i === 0 ? 'chachaball-1' : 'chachaball-2',
                )!.position.x - p.position.x,
              ) > 0.05;
          if (p.pipeHidden)
            hiddenRoots[i] ||= !view.scene
              .getTransformNodeByName(
                i === 0 ? 'chachaball-1' : 'chachaball-2',
              )!
              .isEnabled();
          if (wasHidden[i] && !p.pipeHidden)
            exits.push({
              player: i,
              time: frame / hz,
              position: { ...p.position },
              life: p.life,
            });
          wasHidden[i] = p.pipeHidden;
        });
        if (frame === hz || frame === hz * 2) {
          await view.scene.whenReadyAsync();
          view.scene.render();
        }
      }
      const end = sim.snapshot.players.map((p) => ({
        life: p.life,
        hidden: p.pipeHidden,
        y: p.position.y,
      }));
      sim.reset();
      view.sync(sim.snapshot, 0);
      const reset = sim.snapshot.players.map((p) => ({
        life: p.life,
        hidden: p.pipeHidden,
        vacuum: p.suctionVacuumIndex,
      }));
      Object.assign(window, {
        upVacuumTest: {
          dispose() {
            physics.dispose();
            view.dispose();
            engine.dispose();
          },
        },
      });
      return {
        outlets,
        sizes,
        sounds,
        hidden,
        hiddenRoots,
        shaken,
        exits,
        end,
        reset,
      };
    }, hz);
    await test.info().attach('vacuum-transit', {
      body: JSON.stringify({ hz, ...result }),
      contentType: 'application/json',
    });
    expect(result.hidden, JSON.stringify(result)).toEqual([true, true]);
    expect(result.hiddenRoots).toEqual([true, true]);
    expect(result.shaken).toEqual([true, true]);
    expect(result.end.every((p) => p.life === 'active' && !p.hidden)).toBe(
      true,
    );
    expect(result.exits, JSON.stringify(result)).toHaveLength(2);
    expect(result.sounds.filter((s) => s === 'Vac-o-sux')).toHaveLength(2);
    for (const exit of result.exits) {
      expect(exit.life).toBe('active');
      expect(exit.time).toBeGreaterThan(1.4);
      expect(exit.time).toBeLessThan(1.6);
      expect(exit.position.y).toBeGreaterThan(
        result.outlets[exit.player]!.y - 1.5,
      );
      expect(
        result.sizes.some((s) => s.player === exit.player && s.small),
      ).toBe(true);
      expect(
        result.sizes.some(
          (s) =>
            s.player === exit.player &&
            !s.small &&
            s.time >= exit.time &&
            s.time < 2.5,
        ),
      ).toBe(true);
    }
    expect(result.sounds.filter((s) => s === 'Popout')).toHaveLength(2);
    expect(result.reset.every((p) => !p.hidden && p.vacuum === undefined)).toBe(
      true,
    );
    if (hz === 60)
      await page.screenshot({ path: '/tmp/up-race-native-vacuums.png' });
    await page.evaluate(() =>
      (
        window as unknown as { upVacuumTest: { dispose(): void } }
      ).upVacuumTest.dispose(),
    );
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Up Race first two ramps are climbable with moderate unboosted trackpad input at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    await page.route('**/up-ramp-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-ramp-test');
    const result = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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

      const source = await load('LevelUp');
      const spawn = { x: -12.3, y: -99.60653, z: -2.5 };
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawn,
        spawn2P: [spawn, { x: 2.5, y: -99.60653, z: 12.4 }] as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const view = createHamsterballScene(
        engine,
        world,
        '/__local-roms/hamsterball/Textures/',
      );
      const physics = await createHamsterballPhysics(view.scene, world, true);
      const sim = createHamsterballSimulation(
        world,
        HAMSTERBALL_UP_RACE,
        physics,
        true,
      );
      sim.skipOpening();
      sim.setTimerFrozen(true);
      const path = [];
      for (let n = 0; n < hz * 6; n++) {
        const p = sim.snapshot.players[0]!;
        const z =
          p.position.z < 8
            ? 0.4
            : Math.max(
                -0.4,
                Math.min(0.4, (10 - p.position.z) * 0.5 - p.velocity.z),
              );
        const p2 = sim.snapshot.players[1]!;
        const x2 =
          p2.position.x > -6.5
            ? -0.4
            : Math.max(
                -0.4,
                Math.min(0.4, (-8.5 - p2.position.x) * 0.5 - p2.velocity.x),
              );
        const snap = sim.step(1 / hz, [
          { x: 0, z, boost: false, agility: 1.15 },
          { x: x2, z: 0, boost: false, agility: 1.15 },
        ]);
        view.sync(snap, 1 / hz);
        if (n % Math.max(1, Math.round(hz / 10)) === 0)
          path.push({
            ...snap.players[0]!.position,
            life: snap.players[0]!.life,
            second: {
              ...snap.players[1]!.position,
              life: snap.players[1]!.life,
            },
          });
      }
      await view.scene.whenReadyAsync();
      view.scene.render();
      const p = sim.snapshot.players[0]!;
      const end = { ...p.position, life: p.life, grounded: p.grounded };
      const p2 = sim.snapshot.players[1]!;
      const second = { ...p2.position, life: p2.life };
      physics.dispose();
      view.dispose();
      engine.dispose();
      return { path, end, second };
    }, hz);
    await test.info().attach('first-ramp-trackpad', {
      body: JSON.stringify(result),
      contentType: 'application/json',
    });
    expect(
      result.path.every(
        (p) => p.life === 'active' && p.second.life === 'active',
      ),
    ).toBe(true);
    expect(result.end.z).toBeGreaterThan(7.5);
    expect(result.end.y).toBeCloseTo(-98.4149, 1);
    expect(result.second.x).toBeLessThan(-7.5);
    expect(result.second.y).toBeCloseTo(-98.4149, 1);
  });

for (const hz of [30, 60, 120])
  test(`Up Race first loop receives off-centre trackpad approaches and allows braking on the landing at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-loop-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-loop-test');
    const results = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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

      const source = await load('LevelUp'),
        model = await load('LevelUp-SpeedCylinder');
      const marker = source.markers.find(
        (m) =>
          m.name.startsWith('SPEEDCYLINDER') &&
          Math.trunc(360 - Math.fround(m.rotation.y)) % 360 === 0,
      )!;
      const prop = {
        world: model,
        origin: marker.position,
        motion: 'upSpeedCylinder' as const,
        yaw: (360 * Math.PI) / 180,
        cylinderHeadingDegrees: 360,
      };
      const spawn = {
        x: marker.position.x + 1.7,
        y: marker.position.y + 1,
        z: marker.position.z,
      };
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawn,
        spawn2P: [spawn, spawn] as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const results = [];
      for (const offset of [0.6, 1.7, 2.8])
        for (const side of [-0.5, 0, 0.5]) {
          spawn.x = marker.position.x + offset;
          spawn.z = marker.position.z + side;
          const view = createHamsterballScene(
            engine,
            world,
            '/__local-roms/hamsterball/Textures/',
            [prop],
          );
          const physics = await createHamsterballPhysics(
            view.scene,
            world,
            false,
            [prop],
          );
          const sim = createHamsterballSimulation(
            world,
            HAMSTERBALL_UP_RACE,
            physics,
            false,
            [0, 0],
            () => 0.5,
            [prop],
          );
          sim.reset();
          sim.skipOpening();
          sim.setTimerFrozen(true);
          let launched = false,
            received = false,
            allActive = true;
          const path = [];
          for (let n = 0; n < hz * 5; n++) {
            const before = sim.snapshot.players[0]!;
            const brake = (value: number) =>
              Math.max(-0.3, Math.min(0.3, value));
            // Native contact gravity is weaker than the old constant maximum.
            // Verify a controllable landing, rather than relying on that excess
            // gravity/friction to stop the ball automatically after release.
            const snap = sim.step(1 / hz, [
              {
                x: received
                  ? brake(
                      (-55 - before.position.x) * 0.12 -
                        before.velocity.x * 0.2,
                    )
                  : 0,
                z: received
                  ? brake(
                      (23 - before.position.z) * 0.12 - before.velocity.z * 0.2,
                    )
                  : 0.3,
                agility: 1.15,
                boost: false,
              },
            ]);
            view.sync(snap, 1 / hz);
            const p = snap.players[0]!;
            launched ||= snap.events.some(
              (e) => e.type === 'hamsterballSfx' && e.sound === 'explode',
            );
            if (launched && p.grounded && Math.abs(p.position.y + 73.47) < 0.3)
              received = true;
            allActive &&= p.life === 'active';
            if (n % Math.max(1, Math.round(hz / 10)) === 0)
              path.push({ ...p.position, life: p.life, t: n / hz });
          }
          const p = sim.snapshot.players[0]!;
          results.push({
            offset,
            side,
            launched,
            received,
            allActive,
            end: { ...p.position, grounded: p.grounded, life: p.life },
            path,
          });
          await view.scene.whenReadyAsync();
          view.scene.render();
          physics.dispose();
          view.dispose();
        }
      engine.dispose();
      return results;
    }, hz);
    await test.info().attach('loop-trackpad-landings', {
      body: JSON.stringify(results),
      contentType: 'application/json',
    });
    for (const r of results) {
      expect(r.launched, JSON.stringify(r)).toBe(true);
      expect(r.received, JSON.stringify(r)).toBe(true);
      expect(r.allActive, JSON.stringify(r)).toBe(true);
      expect(r.end.y, JSON.stringify(r)).toBeCloseTo(-73.4732, 1);
      expect(r.end.x).toBeLessThan(-50);
    }
    expect(errors).toEqual([]);
  });

for (const hz of [30, 60, 120])
  test(`Up Race second cylinder clears the crossbar from a ground approach and reaches the upper platform at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-second-launch-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-second-launch-test');
    const results = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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

      const source = await load('LevelUp'),
        model = await load('LevelUp-SpeedCylinder');
      const marker = source.markers.find(
        (m) =>
          m.name.startsWith('SPEEDCYLINDER') &&
          Math.trunc(360 - Math.fround(m.rotation.y)) % 360 !== 0,
      )!;
      const prop = {
        world: model,
        origin: marker.position,
        motion: 'upSpeedCylinder' as const,
        yaw: (269 * Math.PI) / 180,
        cylinderHeadingDegrees: 269,
      };
      const spawn = {
        x: marker.position.x + 1.7,
        y: marker.position.y - 0.5,
        z: marker.position.z,
      };
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawn,
        spawn2P: [spawn, spawn] as const,
      };
      const engine = new Engine(document.querySelector('canvas')!, true);
      const results = [];
      for (const offset of [0.6, 1.7, 2.8])
        for (const side of [0]) {
          spawn.x = marker.position.x + 1.2;
          spawn.z = marker.position.z + offset;
          const view = createHamsterballScene(
            engine,
            world,
            '/__local-roms/hamsterball/Textures/',
            [prop],
          );
          const physics = await createHamsterballPhysics(
            view.scene,
            world,
            false,
            [prop],
          );
          const sim = createHamsterballSimulation(
            world,
            HAMSTERBALL_UP_RACE,
            physics,
            false,
            [0, 0],
            () => 0.5,
            [prop],
          );
          sim.reset();
          sim.skipOpening();
          sim.setTimerFrozen(true);
          let launched = 0,
            received = false,
            allActive = true;
          const path = [];
          for (let n = 0; n < hz * 8; n++) {
            const before = sim.snapshot.players[0]!;
            const brake = (value: number) =>
              Math.max(-0.3, Math.min(0.3, value));
            // Native contact gravity is weaker than the old constant maximum.
            // Verify a controllable landing, rather than relying on that excess
            // gravity/friction to stop the ball automatically after release.
            const snap = sim.step(1 / hz, [
              {
                x: received ? brake(-before.velocity.x * 0.25) : -0.25,
                z: received ? brake(-before.velocity.z * 0.25) : 0,
                agility: 1.15,
                boost: false,
              },
            ]);
            view.sync(snap, 1 / hz);
            const p = snap.players[0]!;
            launched += snap.events.filter(
              (e) => e.type === 'hamsterballSfx' && e.sound === 'explode',
            ).length;
            if (
              launched &&
              p.grounded &&
              p.position.y > -52.6 &&
              p.position.y < -48
            )
              received = true;
            allActive &&= p.life === 'active';
            if (n % Math.max(1, Math.round(hz / 10)) === 0)
              path.push({ ...p.position, life: p.life, t: n / hz });
          }
          const p = sim.snapshot.players[0]!;
          results.push({
            offset,
            side,
            launched,
            received,
            allActive,
            end: { ...p.position, grounded: p.grounded, life: p.life },
            path,
          });
          await view.scene.whenReadyAsync();
          view.scene.render();
          if (hz === 60 && offset === 2.8) {
            Object.assign(window, {
              upSecondLaunch: {
                dispose() {
                  physics.dispose();
                  view.dispose();
                  engine.dispose();
                },
              },
            });
          } else {
            physics.dispose();
            view.dispose();
          }
        }
      if (hz !== 60) engine.dispose();
      return results;
    }, hz);
    await test.info().attach('second-cylinder-ground-approaches', {
      body: JSON.stringify(results),
      contentType: 'application/json',
    });
    for (const r of results) {
      expect(r.launched, JSON.stringify(r)).toBe(1);
      expect(r.received, JSON.stringify(r)).toBe(true);
      expect(r.allActive, JSON.stringify(r)).toBe(true);
      expect(r.end.y, JSON.stringify(r)).toBeGreaterThan(-52.6);
      expect(r.end.y, JSON.stringify(r)).toBeLessThan(-48);
      expect(r.end.grounded).toBe(true);
      expect(r.end.x).toBeLessThan(-95);
    }
    if (hz === 60) {
      await page.screenshot({ path: '/tmp/up-second-cylinder-received.png' });
      await page.evaluate(() =>
        (
          window as unknown as { upSecondLaunch: { dispose(): void } }
        ).upSecondLaunch.dispose(),
      );
    }
    expect(errors).toEqual([]);
  });

test('Up Race climbs the pictured platform from the real vacuum outlet with weak input and has a moderately raised reversed flyover', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
      )
    ).ok(),
    'Requires local Up Race',
  );
  await page.route('**/up-approach-test', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<canvas style="width:100vw;height:100vh"></canvas>',
    }),
  );
  await page.goto('/up-approach-test');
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
    const { HAMSTERBALL_UP_RACE } = (await import(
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

    const world = await load('LevelUp');
    const engine = new Engine(document.querySelector('canvas')!, true);
    const view = createHamsterballScene(
      engine,
      world,
      '/__local-roms/hamsterball/Textures/',
    );
    const physics = await createHamsterballPhysics(view.scene, world, false);
    const sim = createHamsterballSimulation(
      world,
      HAMSTERBALL_UP_RACE,
      physics,
      false,
    );
    const clearance = [];
    for (let n = 0; n < 12; n++) {
      const progress = n * 0.05;
      view.sync(
        { ...sim.snapshot, phase: 'opening', openingProgress: progress },
        1 / 60,
      );
      view.scene.activeCamera!.getViewMatrix(true);
      clearance.push(
        view.scene.activeCamera!.position.y -
          (view.scene.activeCamera! as FreeCamera).getTarget().y,
      );
    }
    view.sync(
      { ...sim.snapshot, phase: 'opening', openingProgress: 0.85 },
      1 / 60,
    );
    const position = view.scene.activeCamera!.position;
    const closeup = { x: position.x, y: position.y, z: position.z };
    sim.skipOpening();
    sim.setTimerFrozen(true);
    let stage = 0,
      hidden = false,
      active = true;
    const path = [];
    const clamp = (v: number) => Math.max(-0.12, Math.min(0.12, v));
    for (let n = 0; n < 60 * 35; n++) {
      const p = sim.snapshot.players[0]!;
      let target: readonly number[] | undefined;
      if (stage === 0) {
        target = [-3.07, 3.07];
        if (p.suctionVacuumIndex !== undefined) stage = 1;
      } else if (stage === 1) {
        hidden ||= p.pipeHidden;
        if (hidden && !p.pipeHidden) {
          stage = 2;
        }
      } else if (stage === 2) {
        target = [2.5, 7.5];
        if (Math.hypot(p.position.x - 2.5, p.position.z - 7.5) < 0.4) stage = 3;
      } else if (stage === 3) {
        target = [2.5, 12.4];
        if (Math.hypot(p.position.x - 2.5, p.position.z - 12.4) < 0.4)
          stage = 4;
      } else target = [-8.3, 12.4];
      const x = target
        ? clamp((target[0]! - p.position.x) * 0.6 - p.velocity.x)
        : 0;
      const z = target
        ? clamp((target[1]! - p.position.z) * 0.6 - p.velocity.z)
        : 0;
      const snap = sim.step(1 / 60, [{ x, z, boost: false, agility: 1.15 }]);
      view.sync(snap, 1 / 60);
      active &&= !['falling', 'shattered', 'respawning'].includes(
        snap.players[0]!.life,
      );
      if (n % 60 === 0)
        path.push({
          stage,
          ...snap.players[0]!.position,
          life: snap.players[0]!.life,
        });
      if (stage === 4 && p.position.x < -7.5 && p.position.y > -98.6) break;
    }
    const end = {
      ...sim.snapshot.players[0]!.position,
      life: sim.snapshot.players[0]!.life,
    };
    await view.scene.whenReadyAsync();
    view.scene.render();
    Object.assign(window, {
      upApproachTest: {
        seek(progress: number) {
          view.sync(
            { ...sim.snapshot, phase: 'opening', openingProgress: progress },
            1 / 60,
          );
          view.scene.render();
        },
        dispose() {
          physics.dispose();
          view.dispose();
          engine.dispose();
        },
      },
    });
    return {
      clearance,
      closeup,
      spawn: world.spawn1P,
      end,
      active,
      stage,
      path,
    };
  });
  await test.info().attach('weak-input-real-outlet', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
  expect(result.active, JSON.stringify(result)).toBe(true);
  expect(result.stage).toBe(4);
  expect(result.end.x).toBeLessThan(-7.5);
  expect(result.end.y).toBeCloseTo(-98.4149, 1);
  expect(Math.min(...result.clearance)).toBeGreaterThanOrEqual(23.99);
  expect(Math.max(...result.clearance)).toBeLessThanOrEqual(24.01);
  expect(result.closeup.x).toBeGreaterThan(result.spawn.x);
  expect(result.closeup.z).toBeLessThan(result.spawn.z);
  for (const progress of [0.3, 0.85]) {
    await page.evaluate(
      (progress) =>
        (
          window as unknown as { upApproachTest: { seek(p: number): void } }
        ).upApproachTest.seek(progress),
      progress,
    );
    await page.screenshot({ path: `/tmp/up-opening-fixed-${progress}.png` });
  }
  await page.evaluate(() =>
    (
      window as unknown as { upApproachTest: { dispose(): void } }
    ).upApproachTest.dispose(),
  );
});

for (const hz of [30, 60, 120])
  test(`Up Race left ramp restarts from rest across its entry seam at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    await page.route('**/up-left-seam-test', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-left-seam-test');
    const results = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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

      const source = await load('LevelUp');
      const spawn = { x: -12.3, y: -99.60653, z: -0.8 };
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawn,
        spawn2P: [spawn, spawn] as const,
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
        HAMSTERBALL_UP_RACE,
        physics,
        false,
      );
      const results = [];
      for (const x of [-13.5, -12.3, -11.3])
        for (const z of [-2.5, -0.8, 0]) {
          spawn.x = x;
          spawn.z = z;
          sim.reset();
          sim.skipOpening();
          sim.setTimerFrozen(true);
          for (let n = 0; n < hz / 2; n++) sim.step(1 / hz, []);
          let active = true;
          for (let n = 0; n < hz * 20; n++) {
            const p = sim.snapshot.players[0]!;
            const input =
              p.position.z < 8
                ? 0.12
                : Math.max(
                    -0.12,
                    Math.min(0.12, (9 - p.position.z) * 0.5 - p.velocity.z),
                  );
            const snap = sim.step(1 / hz, [
              {
                x: Math.max(
                  -0.12,
                  Math.min(0.12, (-12.3 - p.position.x) * 0.6 - p.velocity.x),
                ),
                z: input,
                boost: false,
                agility: 1.15,
              },
            ]);
            active &&= snap.players[0]!.life === 'active';
          }
          const p = sim.snapshot.players[0]!;
          results.push({
            x,
            z,
            active,
            end: { ...p.position, grounded: p.grounded },
          });
        }
      view.sync(sim.snapshot, 1 / 60);
      await view.scene.whenReadyAsync();
      view.scene.render();
      physics.dispose();
      view.dispose();
      engine.dispose();
      return results;
    }, hz);
    await test.info().attach('left-ramp-rest-seam', {
      body: JSON.stringify(results),
      contentType: 'application/json',
    });
    for (const r of results) {
      expect(r.active, JSON.stringify(r)).toBe(true);
      expect(r.end.y, JSON.stringify(r)).toBeCloseTo(-98.4149, 1);
      expect(r.end.z, JSON.stringify(r)).toBeGreaterThan(7.5);
    }
  });

for (const hz of [30, 60, 120])
  test(`Up Race restarts uphill across its walkable slope families at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    await page.route('**/up-slope-families', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-slope-families');
    const results = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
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

      const source = await load('LevelUp');
      const spawn = { x: 0, y: 0, z: 0 };
      const world = {
        ...source,
        goalBounds: null,
        spawn1P: spawn,
        spawn2P: [spawn, spawn] as const,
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
        HAMSTERBALL_UP_RACE,
        physics,
        false,
      );
      const samples = [
        {
          name: 'post-lifter',
          x: -71.7528,
          y: -68.4732,
          z: 27.3908,
          dx: 0,
          dz: 1,
        },
        { name: 'goal', x: -112.9521, y: -50.4257, z: 36.5323, dx: -1, dz: 0 },
        {
          name: 'goal-front-approach',
          x: -104.2,
          y: -51.617,
          z: 35.3044,
          dx: -1,
          dz: 0,
        },
        {
          name: 'goal-rear-approach',
          x: -102.5625,
          y: -51.975,
          z: 52.793,
          dx: -1,
          dz: 0,
        },
        {
          name: 'upper-cylinder-approach',
          x: -71.3439,
          y: -68.1376,
          z: 45.7415,
          dx: -1,
          dz: 0,
        },
        {
          name: 'first-left',
          x: -13.0275,
          y: -98.8121,
          z: 4.291,
          dx: 0,
          dz: 1,
        },
        {
          name: 'first-right',
          x: -4.2775,
          y: -98.8121,
          z: 11.791,
          dx: -1,
          dz: 0,
        },
        { name: 'maze', x: -20.3269, y: -94.2482, z: 30.7377, dx: -1, dz: 0 },
      ];
      const results = [];
      const marble = view.scene.getMeshByName('hb-phys-marble-0')!;
      const zero = marble.position.clone().setAll(0);
      for (const sample of samples) {
        Object.assign(spawn, sample);
        spawn.y += 0.04;
        sim.reset();
        sim.skipOpening();
        sim.setTimerFrozen(true);
        for (let n = 0; n < hz / 2; n++) sim.step(1 / hz, []);
        // Isolate restart on the actual slope from the preceding downhill roll.
        physics.setMarbleVelocity?.(0, zero);
        marble.physicsBody!.setAngularVelocity(zero);
        const before = { ...sim.snapshot.players[0]!.position };
        let active = true;
        for (let n = 0; n < hz * 2; n++) {
          const snap = sim.step(1 / hz, [
            {
              x: sample.dx * 0.15,
              z: sample.dz * 0.15,
              boost: false,
              agility: 1.15,
            },
          ]);
          active &&= snap.players[0]!.life === 'active';
        }
        const end = { ...sim.snapshot.players[0]!.position };
        results.push({
          name: sample.name,
          active,
          before,
          end,
          progress:
            (end.x - before.x) * sample.dx + (end.z - before.z) * sample.dz,
        });
      }
      physics.dispose();
      view.dispose();
      engine.dispose();
      return results;
    }, hz);
    await test.info().attach('all-walkable-slope-families', {
      body: JSON.stringify(results),
      contentType: 'application/json',
    });
    for (const r of results) {
      expect(r.active, JSON.stringify(r)).toBe(true);
      expect(r.progress, JSON.stringify(r)).toBeGreaterThan(0.1);
      expect(r.end.y - r.before.y, JSON.stringify(r)).toBeGreaterThan(0.02);
    }
  });

for (const hz of [30, 60, 120]) {
  test(`Up Race reaches GOAL through either final ramp from rest without boost at ${hz} Hz`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD',
        )
      ).ok(),
      'Requires local Up Race',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/up-goal-ramps', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<canvas style="width:100vw;height:100vh"></canvas>',
      }),
    );
    await page.goto('/up-goal-ramps');
    const results = await page.evaluate(async (hz) => {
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
      const { HAMSTERBALL_UP_RACE } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const source = parseMeshWorld(
        new Uint8Array(
          await (
            await fetch('/__local-roms/hamsterball/Levels/LevelUp.MESHWORLD')
          ).arrayBuffer(),
        ),
      );
      const spawn = { x: -99, y: -52.3, z: 35.7 };
      const world = {
        ...source,
        spawn1P: spawn,
        spawn2P: [spawn, spawn] as const,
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
        HAMSTERBALL_UP_RACE,
        physics,
        false,
      );
      const results = [];
      const goal = source.goalBounds!;
      const gx = (goal.minX + goal.maxX) / 2,
        gz = (goal.minZ + goal.maxZ) / 2;
      for (const z of [35.7, 53]) {
        spawn.z = z;
        sim.reset();
        sim.skipOpening();
        sim.setTimerFrozen(true);
        for (let n = 0; n < hz; n++) sim.step(1 / hz, []);
        const before = { ...sim.snapshot.players[0]!.position };
        const waypoints = [
          [-125.5, z],
          [-125.5, gz],
          [gx, gz],
        ] as const;
        let stage = 0,
          active = true,
          goalEvents = 0,
          reverseTravel = 0;
        for (
          let n = 0;
          n < hz * 30 && sim.snapshot.players[0]!.life !== 'goal';
          n++
        ) {
          const p = sim.snapshot.players[0]!;
          const [tx, tz] = waypoints[Math.min(stage, 2)]!;
          const dx = tx - p.position.x,
            dz = tz - p.position.z;
          if (Math.hypot(dx, dz) < 0.5 && stage < 2) stage++;
          const clamp = (v: number) => Math.max(-0.2, Math.min(0.2, v));
          const previousX = p.position.x;
          const snap = sim.step(1 / hz, [
            {
              x: clamp(dx * 0.22 - p.velocity.x * 0.25),
              z: clamp(dz * 0.22 - p.velocity.z * 0.25),
              boost: false,
              agility: 1.15,
            },
          ]);
          view.sync(snap, 1 / hz);
          const end = snap.players[0]!;
          if (stage === 0)
            reverseTravel += Math.max(0, end.position.x - previousX);
          active &&= end.life === 'active' || end.life === 'goal';
          goalEvents += snap.events.filter((e) => e.type === 'goal').length;
        }
        results.push({
          z,
          before,
          end: { ...sim.snapshot.players[0]!.position },
          life: sim.snapshot.players[0]!.life,
          active,
          goalEvents,
          reverseTravel,
        });
      }
      view.sync(sim.snapshot, 0);
      await view.scene.whenReadyAsync();
      view.scene.render();
      if (hz === 60)
        Object.assign(window, {
          upGoalFixture: {
            dispose() {
              physics.dispose();
              view.dispose();
              engine.dispose();
            },
          },
        });
      else {
        physics.dispose();
        view.dispose();
        engine.dispose();
      }
      return results;
    }, hz);
    await test.info().attach('final-ramp-routes', {
      body: JSON.stringify(results),
      contentType: 'application/json',
    });
    for (const r of results) {
      expect(r.active, JSON.stringify(r)).toBe(true);
      expect(r.life, JSON.stringify(r)).toBe('goal');
      expect(r.goalEvents).toBe(1);
      expect(r.end.y - r.before.y).toBeGreaterThan(3);
      expect(r.reverseTravel, JSON.stringify(r)).toBeLessThan(0.5);
    }
    if (hz === 60) {
      await page.screenshot({ path: '/tmp/up-native-gravity-goal.png' });
      await page.evaluate(() =>
        (
          window as unknown as { upGoalFixture: { dispose(): void } }
        ).upGoalFixture.dispose(),
      );
    }
    expect(errors).toEqual([]);
  });
}
