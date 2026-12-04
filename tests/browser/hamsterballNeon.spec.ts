import type * as CatalogModule from '../../src/remaster/hamsterball/hamsterballCatalog';
import { expect, test } from '@playwright/test';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type {
  HavokHamsterballBackend,
  HamsterballMovingProp,
} from '../../src/remaster/hamsterball/createHamsterballPhysics';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

interface NeonHarness {
  sim: ReturnType<typeof createHamsterballSimulation>;
  world: ParsedMeshWorld;
  physics: HavokHamsterballBackend;
  props: HamsterballMovingProp[];
}

test('Neon uses native luminous materials, live disappearing collisions and independent player lights', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/LevelDark.MESHWORLD',
      )
    ).ok(),
    'Requires local Neon assets',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [file, capture] of [
    [
      'createHamsterballSimulation',
      'window.neonTest={sim:value,world:args[0],physics:args[2],props:args[6]}',
    ],
    ['createHamsterballScene', 'window.neonView=value'],
  ])
    await page.route(
      `**/src/remaster/hamsterball/${file}.ts*`,
      async (route) => {
        const response = await route.fetch();
        const body =
          (await response.text()).replace(
            `export function ${file}(`,
            `function ${file}Actual(`,
          ) +
          `\nexport function ${file}(...args){const value=${file}Actual(...args);${capture};return value;}`;
        await route.fulfill({ response, body });
      },
    );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(7);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Neon Race' })
    .getByRole('button', { name: '2P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('NEON RACE');
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('PLAYING');
  await page.waitForFunction(() => {
    const view = (window as unknown as { neonView: HamsterballSceneView })
      .neonView;
    return view.scene.isReady();
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.screenshot({ path: '/tmp/mm-neon-light-corrected.png' });
  const result = await page.evaluate(async () => {
    const { neonTest: h, neonView: view } = window as unknown as {
      neonTest: NeonHarness;
      neonView: HamsterballSceneView;
    };
    view.scene.getEngine().stopRenderLoop();
    // Read the real GPU image: yellow emission properties alone do not catch
    // Babylon's additive white emissive-texture contribution.
    view.scene.render();
    const engine = view.scene.getEngine();
    const buffer = (await engine.readPixels(
      0,
      0,
      engine.getRenderWidth(),
      engine.getRenderHeight(),
    ))!;
    const pixels = new Uint8Array(
      buffer.buffer,
      buffer.byteOffset,
      buffer.byteLength,
    );
    let whitePixels = 0,
      yellowPixels = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i]! > 180 && pixels[i + 1]! > 180) {
        if (pixels[i + 2]! > 180) whitePixels++;
        if (pixels[i + 2]! < 40) yellowPixels++;
      }
    }
    const nativeLight = view.scene.getLightByName('hb-neon-light-1')!;
    const decals = view.scene.materials.flatMap((material) => {
      const mat = material as StandardMaterial;
      return /(?:Decal-Start|Decal-Warning)\.png/i.test(
        mat.diffuseTexture?.name ?? '',
      )
        ? [
            {
              color: mat.emissiveColor.asArray(),
              textured: !!mat.diffuseTexture && !mat.emissiveTexture,
            },
          ]
        : [];
    });
    const lighting = {
      color: nativeLight.diffuse.asArray(),
      intensity: nativeLight.intensity,
      range: nativeLight.range,
      ambient: view.scene.getLightByName('hb-hemi')!.intensity,
      shader: view.scene.meshes.some((mesh) =>
        mesh.subMeshes?.some((sub) =>
          sub.effect?.fragmentSourceCode.includes('1.6*length(direction)'),
        ),
      ),
    };
    h.sim.reset();
    h.sim.skipOpening();
    h.sim.setTimerFrozen(true);
    const floorIndices = h.props.flatMap((p, i) =>
      p.motion === 'neonFloor' ? [i] : [],
    );
    let missing = false,
      returned = false;
    for (let frame = 0; frame < 300; frame++) {
      const snap = h.sim.step(1 / 60, []);
      view.sync(snap, 1 / 60);
      const absent = floorIndices.some(
        (i) =>
          !(view.scene.getMeshByName(`hb-moving-prop-col-${i}`) as Mesh)
            .physicsBody!.shape,
      );
      if (absent) missing = true;
      else if (missing) returned = true;
    }
    const floor = floorIndices[0]!;
    const body = (
      view.scene.getMeshByName(`hb-moving-prop-col-${floor}`) as Mesh
    ).physicsBody!;
    h.physics.setHamsterballPropSolid!(floor, false);
    const detached = !body.shape;
    h.sim.reset();
    const restored = !!body.shape;
    const { createHamsterballSimulation: createSim } = (await import(
      '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
    )) as { createHamsterballSimulation: typeof createHamsterballSimulation };
    const { getHamsterballCourse } = (await import(
      '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
    )) as typeof CatalogModule;
    const off = h.world.batches.find((b) => b.name === 'E:LIGHTSOFF')!;
    const ids = off.indices.slice(0, 3),
      pos = h.world.positions;
    const spawn = {
      x: ids.reduce((s, i) => s + pos[i * 3]!, 0) / 3,
      y: ids.reduce((s, i) => s + pos[i * 3 + 1]!, 0) / 3 + 0.01,
      z: ids.reduce((s, i) => s + pos[i * 3 + 2]!, 0) / 3,
    };
    const sim = createSim(
      { ...h.world, spawn2P: [spawn, h.world.spawn2P[1]] },
      getHamsterballCourse(7)!,
      h.physics,
      true,
      [0, 0],
      () => 0.5,
      h.props,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    for (let i = 0; i < 10; i++) view.sync(sim.step(1 / 60, []), 1 / 60);
    const lights = sim.snapshot.hamsterballNeon!.lights;
    const enabled = [
      view.scene.getLightByName('hb-neon-light-1')!.isEnabled(),
      view.scene.getLightByName('hb-neon-light-2')!.isEnabled(),
    ];
    const glow = view.scene.materials.some((m) => {
      const color = (
        m as unknown as { emissiveColor?: { r: number; g: number; b: number } }
      ).emissiveColor;
      return !!color && color.r > 0.9 && color.g > 0.8 && color.b < 0.1;
    });
    const goal = h.world.goalBounds!;
    const atGoal = {
      x: (goal.minX + goal.maxX) / 2,
      y: goal.maxY + 0.01,
      z: (goal.minZ + goal.maxZ) / 2,
    };
    const finish = createSim(
      { ...h.world, spawn2P: [atGoal, { ...atGoal, z: atGoal.z + 0.3 }] },
      getHamsterballCourse(7)!,
      h.physics,
      true,
      [0, 0],
      () => 0.5,
      h.props,
    );
    finish.skipOpening();
    finish.setTimerFrozen(true);
    let goalEvents = 0;
    for (let frame = 0; frame < 60; frame++) {
      const snapshot = finish.step(1 / 60, []);
      goalEvents += snapshot.events.filter((e) => e.type === 'goal').length;
      view.sync(snapshot, 1 / 60);
    }
    return {
      whitePixels,
      yellowPixels,
      decals,
      lighting,
      finish: finish.snapshot.phase,
      goalEvents,
      platforms: h.props.filter((p) => p.motion === 'neonPlatform').length,
      floors: floorIndices.length,
      missing,
      returned,
      detached,
      restored,
      lights,
      enabled,
      glow,
    };
  });
  expect(result.finish).toBe('finished');
  expect(result.yellowPixels).toBeGreaterThan(100);
  expect(result.whitePixels).toBeLessThan(20);
  expect(result.decals).toHaveLength(2);
  for (const decal of result.decals) {
    expect(decal.color[0]).toBeGreaterThan(0.98);
    expect(decal.color[1]).toBeGreaterThan(0.98);
    expect(decal.color[2]).toBe(0);
    expect(decal.textured).toBe(true);
  }
  expect(result.lighting).toEqual({
    color: [1, 1, 0],
    intensity: 10,
    range: 10,
    ambient: 0,
    shader: true,
  });
  expect(result.goalEvents).toBe(2);
  expect(result.platforms).toBe(4);
  expect(result.floors).toBe(18);
  expect(result.missing).toBe(true);
  expect(result.returned).toBe(true);
  expect(result.detached).toBe(true);
  expect(result.restored).toBe(true);
  expect(result.lights).toEqual([false, true]);
  expect(result.enabled).toEqual([false, true]);
  expect(result.glow).toBe(true);
  await page.keyboard.press('s');
  await page.screenshot({ path: '/tmp/mm-neon-local.png' });
  await page.locator('#btn-attract').click();
  await page.waitForFunction(
    () =>
      (window as unknown as { neonView: HamsterballSceneView }).neonView.scene
        .isDisposed,
  );
  expect(errors).toEqual([]);
});
