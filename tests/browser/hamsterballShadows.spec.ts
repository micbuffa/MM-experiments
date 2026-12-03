import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { RemasterSnapshot } from '../../src/remaster/engine/remasterSimulation';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';
import { expect, test } from '@playwright/test';

interface ShadowInspection {
  view: HamsterballSceneView;
  world: ParsedMeshWorld;
  snapshot: RemasterSnapshot;
}

for (const name of [
  'Beginner',
  'Cascade',
  'Intermediate',
  'Dizzy',
  'Tower',
  'Up',
]) {
  test(`${name} shadows cover the course and stay anchored when the player and camera move`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level1.MESHWORLD',
        )
      ).ok(),
      'Requires the local Hamsterball installation',
    );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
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
              'function createHamsterballSceneForShadowTest(',
            ) +
            `
export function createHamsterballScene(...args) {
  const view = createHamsterballSceneForShadowTest(...args);
  const inspection = { view, world: args[1] };
  const sync = view.sync.bind(view);
  view.sync = (snapshot, dt) => { inspection.snapshot = snapshot; sync(snapshot, dt); };
  window.shadowInspection = inspection;
  return view;
}`,
        });
      },
    );
    await page.goto('/remaster.html');
    await expect(page.locator('#hud-status')).toHaveText('ATTRACT');
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: `${name} Race` })
      .getByRole('button', { name: '1P', exact: true })
      .click();
    await expect(page.locator('#hud-level-label')).toContainText(
      name.toUpperCase(),
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('PLAYING');
    await page.waitForFunction(() => {
      const { view } = (
        window as unknown as { shadowInspection: ShadowInspection }
      ).shadowInspection;
      return view.scene.getFrameId() > 3;
    });
    const result = await page.evaluate(() => {
      const { view, world, snapshot } = (
        window as unknown as { shadowInspection: ShadowInspection }
      ).shadowInspection;
      const sun = view.scene.getLightByName('hb-sun')!;
      const shadows = sun.getShadowGenerator() as ShadowGenerator;
      const before = Array.from(shadows.getTransformMatrix().asArray());
      const points = [
        world.spawn1P,
        ...world.spawn2P,
        ...world.safeSpots,
        ...world.flags.map((flag) => flag.position),
      ];
      if (world.goalBounds) {
        const b = world.goalBounds;
        points.push({
          x: (b.minX + b.maxX) / 2,
          y: b.maxY,
          z: (b.minZ + b.maxZ) / 2,
        });
      }
      const outside = points.filter(({ x, y, z }) => {
        const w =
          x * before[3]! + y * before[7]! + z * before[11]! + before[15]!;
        const project = (axis: number) =>
          (x * before[axis]! +
            y * before[axis + 4]! +
            z * before[axis + 8]! +
            before[axis + 12]!) /
          w;
        // WebGL uses [-1, 1] clip depth, unlike WebGPU's [0, 1].
        return [0, 1, 2].some(
          (axis) =>
            !Number.isFinite(project(axis)) ||
            Math.abs(project(axis)) > 1.00001,
        );
      });
      const destination = world.safeSpots.at(-1)!;
      const moved = {
        ...snapshot,
        players: snapshot.players.map((player) => ({
          ...player,
          position: destination,
        })),
      };
      for (let frame = 0; frame < 120; frame++) view.sync(moved, 1 / 60);
      view.scene.render();
      const after = Array.from(shadows.getTransformMatrix().asArray());
      return {
        outside,
        points: points.length,
        before,
        after,
        mapSize: shadows.getShadowMap()!.getSize().width,
        refresh: shadows.getShadowMap()!.refreshRate,
      };
    });
    expect(result.points).toBeGreaterThan(3);
    expect(result.outside).toEqual([]);
    expect(result.after).toEqual(result.before);
    expect(result.mapSize).toBe(2048);
    expect(result.refresh).toBe(2);
    await page.locator('#btn-attract').click();
    await page.waitForFunction(
      () =>
        (window as unknown as { shadowInspection: ShadowInspection })
          .shadowInspection.view.scene.isDisposed,
    );
    expect(errors).toEqual([]);
  });
}
