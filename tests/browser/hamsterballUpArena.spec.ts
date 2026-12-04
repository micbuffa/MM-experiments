import { expect, test } from '@playwright/test';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type { HamsterballMovingProp } from '../../src/remaster/hamsterball/createHamsterballPhysics';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';

interface ArenaHarness {
  sim: ReturnType<typeof createHamsterballSimulation>;
  world: ParsedMeshWorld;
  props: HamsterballMovingProp[];
}

test('Up Arena requires its own secret, runs its86-unit lifter, and disposes cleanly', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Up.MESHWORLD',
      )
    ).ok(),
    'Requires local Up Arena',
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  for (const [file, capture] of [
    [
      'createHamsterballSimulation',
      'window.upArenaTest={sim:value,world:args[0],props:args[6]}',
    ],
    ['createHamsterballScene', 'window.upArenaView=value'],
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
  await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-up-arena')).toBeDisabled();
  await page.evaluate(() =>
    localStorage.setItem(
      'chachaball.progress.v1',
      JSON.stringify({
        version: 1,
        difficulty: 'normal',
        dizzyArenaUnlocked: false,
        towerArenaUnlocked: false,
        upArenaUnlocked: true,
      }),
    ),
  );
  await page.reload();
  await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-dizzy-arena')).toBeDisabled();
  await expect(page.locator('#btn-hb-tower-arena')).toBeDisabled();
  await page.locator('#btn-hb-up-arena').click();
  await expect(page.locator('#hud-level-label')).toContainText('UP ARENA');
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  await page.keyboard.press('Space');
  await expect(page.locator('#hud-status')).toHaveText('RUMBLE');
  const result = await page.evaluate(() => {
    const {
      upArenaTest: { sim, props, world },
      upArenaView: view,
    } = window as unknown as {
      upArenaTest: ArenaHarness;
      upArenaView: HamsterballSceneView;
    };
    view.scene.getEngine().stopRenderLoop();
    sim.reset();
    sim.skipOpening();
    sim.setTimerFrozen(true);
    const heights: number[] = [];
    for (let tick = 1; tick <= 154; tick++) {
      const snapshot = sim.step(0.011, []);
      view.sync(snapshot, 0.011);
      if ([60, 88, 89, 139, 153, 154].includes(tick))
        heights.push(snapshot.hamsterballPropHeights![0]!);
    }
    const after = sim.snapshot;
    return {
      travel: props.map((p) => p.lifterTravelSource),
      heights,
      players: after.players.length,
      arena: !!after.hamsterballArena,
      platforms: world.markers.filter((m) => m.name === 'PLATFORM').length,
      rootHeight:
        view.scene.getTransformNodeByName('hb-prop-0')!.position.y -
        props[0]!.origin.y,
    };
  });
  expect(result.travel).toEqual([86]);
  expect(result.heights).toEqual([0, 2.1, 2.15, 2.15, 0.05, 0]);
  expect(result.players).toBe(2);
  expect(result.arena).toBe(true);
  expect(result.platforms).toBe(4);
  expect(result.rootHeight).toBeCloseTo(0);
  await page.screenshot({ path: '/tmp/mm-up-arena-local.png' });
  await page.locator('#btn-attract').click();
  await page.waitForFunction(
    () =>
      (window as unknown as { upArenaView: HamsterballSceneView }).upArenaView
        .scene.isDisposed,
  );
  expect(errors).toEqual([]);
});
