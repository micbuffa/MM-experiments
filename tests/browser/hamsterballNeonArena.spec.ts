import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { expect, test } from '@playwright/test';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type {
  HavokHamsterballBackend,
  HamsterballMovingProp,
} from '../../src/remaster/hamsterball/createHamsterballPhysics';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';

test('Neon Arena unlocks independently and renders its native solid/blink/absent ring in2P', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Neon.MESHWORLD',
      )
    ).ok(),
    'Requires local native assets',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() =>
    localStorage.setItem(
      'chachaball.progress.v1',
      JSON.stringify({
        version: 1,
        difficulty: 'normal',
        dizzyArenaUnlocked: false,
        neonArenaUnlocked: true,
      }),
    ),
  );
  for (const [file, capture] of [
    [
      'createHamsterballSimulation',
      'window.arenaSim=value;window.arenaPhysics=args[2];window.arenaProps=args[6]',
    ],
    ['createHamsterballScene', 'window.arenaView=value'],
  ])
    await page.route(
      `**/src/remaster/hamsterball/${file}.ts*`,
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body:
            (await response.text()).replace(
              `export function ${file}(`,
              `function ${file}Actual(`,
            ) +
            `\nexport function ${file}(...args){${file === 'createHamsterballSimulation' ? 'args[5]=()=>.03;' : ''}const value=${file}Actual(...args);${capture};return value;}`,
        });
      },
    );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeDisabled();
  await expect(page.locator('#btn-hb-neon-arena')).toBeEnabled();
  await page.locator('#btn-hb-neon-arena').click();
  await expect(page.locator('#hud-level-label')).toContainText('NEON ARENA');
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  await page.keyboard.press('Space');
  const result = await page.evaluate(() => {
    const h = window as unknown as {
      arenaSim: ReturnType<typeof createHamsterballSimulation>;
      arenaView: HamsterballSceneView;
      arenaPhysics: HavokHamsterballBackend;
      arenaProps: HamsterballMovingProp[];
    };
    const { arenaSim: sim, arenaView: view, arenaProps: props } = h;
    view.scene.getEngine().stopRenderLoop();
    sim.reset();
    sim.skipOpening();
    const ring = props.findIndex((p) => p.motion === 'neonFloor');
    const body = (
      view.scene.getMeshByName(`hb-moving-prop-col-${ring}`) as Mesh
    ).physicsBody!;
    const checkpoints = [];
    for (let n = 1; n <= 228; n++) {
      const snapshot = sim.step(0.011, []);
      view.sync(snapshot, 0.011);
      if ([1, 3, 5, 78, 153, 228].includes(n))
        checkpoints.push({
          tick: n,
          visible: snapshot.hamsterballNeon!.visible[ring],
          solid: !!body.shape,
        });
    }
    sim.reset();
    view.sync(sim.snapshot, 0.011);
    view.scene.render();
    return {
      ringTriangles: props[ring]!.world.batches.reduce(
        (n, b) => n + b.indices.length / 3,
        0,
      ),
      badBallYellow: view.scene.meshes
        .filter((m) => m.name.startsWith('hb-native-8ball-'))
        .every((m) => {
          const mat = m.material as StandardMaterial;
          return (
            mat.emissiveColor.r === 1 &&
            mat.emissiveColor.g === 1 &&
            mat.emissiveColor.b === 0
          );
        }),
      pointLights: view.scene.lights.filter(
        (l) => l.getClassName() === 'PointLight',
      ).length,
      players: sim.snapshot.players.length,
      cameras: view.scene.activeCameras!.length,
      restored: !!body.shape,
      checkpoints,
    };
  });
  expect(result).toMatchObject({
    ringTriangles: 420,
    badBallYellow: true,
    pointLights: 1,
    players: 2,
    cameras: 1,
    restored: true,
  });
  expect(result.checkpoints).toEqual([
    { tick: 1, visible: true, solid: true },
    { tick: 3, visible: false, solid: true },
    { tick: 5, visible: true, solid: true },
    { tick: 78, visible: false, solid: false },
    { tick: 153, visible: false, solid: true },
    { tick: 228, visible: true, solid: true },
  ]);
  await page.screenshot({ path: '/tmp/mm-neon-arena-native.png' });
  expect(errors).toEqual([]);
});
