import { expect, test } from '@playwright/test';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type {
  HavokHamsterballBackend,
  HamsterballMovingProp,
} from '../../src/remaster/hamsterball/createHamsterballPhysics';

test('Expert Arena keeps four fans dormant during opening, schedules one wind source and resets independently in2P', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Expert.MESHWORLD',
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
        expertArenaUnlocked: true,
      }),
    ),
  );
  for (const [file, capture] of [
    [
      'createHamsterballSimulation',
      'window.expertArenaSim=value;window.expertArenaProps=args[6];window.expertArenaPhysics=args[2]',
    ],
    ['createHamsterballScene', 'window.expertArenaView=value'],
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
            `\nexport function ${file}(...args){${file === 'createHamsterballSimulation' ? 'args[5]=()=>.25;' : ''}const value=${file}Actual(...args);${capture};return value;}`,
        });
      },
    );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await expect(page.locator('#btn-hb-neon-arena')).toBeDisabled();
  await expect(page.locator('#btn-hb-expert-arena')).toBeEnabled();
  await page.locator('#btn-hb-expert-arena').click();
  await expect(page.locator('#hud-level-label')).toContainText('EXPERT ARENA');
  await expect(page.locator('#btn-players')).toHaveText('Mode: 2P');
  const result = await page.evaluate(() => {
    const h = window as unknown as {
      expertArenaSim: ReturnType<typeof createHamsterballSimulation>;
      expertArenaView: HamsterballSceneView;
      expertArenaPhysics: HavokHamsterballBackend;
      expertArenaProps: HamsterballMovingProp[];
    };
    const {
      expertArenaSim: sim,
      expertArenaView: view,
      expertArenaPhysics: physics,
      expertArenaProps: props,
    } = h;
    view.scene.getEngine().stopRenderLoop();
    sim.reset();
    sim.setTimerFrozen(true);
    const bodies = props.flatMap((p, i) =>
      p.motion === 'expertFanBody' ? [{ index: i, origin: p.origin }] : [],
    );
    const blades = props.flatMap((p, i) =>
      p.motion === 'expertFanBlades' ? [i] : [],
    );
    for (let i = 0; i < 100; i++) view.sync(sim.step(0.011, []), 0.011);
    const openingRemaining = sim.snapshot.hamsterballExpert!.arenaFanRemaining;
    sim.skipOpening();
    const sounds: string[] = [];
    for (let i = 0; i < 499; i++) {
      const s = sim.step(0.011, []);
      view.sync(s, 0.011);
      sounds.push(
        ...s.events.flatMap((e) =>
          e.type === 'hamsterballSfx' ? [e.sound] : [],
        ),
      );
    }
    const beforeActivation = sounds.filter((s) => s === 'fan-start').length;
    let snap = sim.step(0.011, []);
    view.sync(snap, 0.011);
    sounds.push(
      ...snap.events.flatMap((e) =>
        e.type === 'hamsterballSfx' ? [e.sound] : [],
      ),
    );
    for (let i = 0; i < 100; i++) view.sync(sim.step(0.011, []), 0.011);
    const risen = bodies.filter(
      (b) =>
        sim.snapshot.hamsterballExpert!.poses[b.index]!.position.y >
        b.origin.y - 1,
    ).length;
    const windLife = sim.snapshot.players[0]!.life;
    const windInitial = sim.snapshot.players[0]!.position;
    physics.teleportMarble(0, { x: 0.064, y: 0, z: 4 });
    sim.step(0.011, []);
    const start = sim.snapshot.players[0]!.position;
    for (let i = 0; i < 10; i++) view.sync(sim.step(0.011, []), 0.011);
    const windFinal = sim.snapshot.players[0]!.position;
    const windFinalLife = sim.snapshot.players[0]!.life;
    const moved = sim.snapshot.players[0]!.position.z - start.z;
    const velocity = sim.snapshot.players[0]!.velocity;
    for (
      let n = 0;
      n < 1500 &&
      sim.snapshot.hamsterballExpert!.arenaFanRemaining !== 1 &&
      sim.snapshot.phase === 'playing';
      n++
    )
      sim.step(0.011, []);
    const angleBefore =
      sim.snapshot.hamsterballExpert!.poses[blades[1]!]!.pitch;
    snap = sim.step(0.011, []);
    const speedBefore = Math.abs(
      snap.hamsterballExpert!.poses[blades[1]!]!.pitch - angleBefore,
    );
    const resetDelay = snap.hamsterballExpert!.arenaFanRemaining;
    for (let i = 0; i < 199; i++) sim.step(0.011, []);
    const angleAfter = sim.snapshot.hamsterballExpert!.poses[blades[1]!]!.pitch;
    snap = sim.step(0.011, []);
    const speedAfter = Math.abs(
      snap.hamsterballExpert!.poses[blades[1]!]!.pitch - angleAfter,
    );
    sim.reset();
    view.sync(sim.snapshot, 0.011);
    view.scene.render();
    return {
      start,
      windFinal,
      windFinalLife,
      windLife,
      windInitial,
      phase: sim.snapshot.phase,
      fans: bodies.length,
      blades: blades.length,
      openingRemaining,
      beforeActivation,
      starts: sounds.filter((s) => s === 'fan-start').length,
      risen,
      moved,
      velocity,
      resetDelay,
      speedBefore,
      speedAfter,
      resetRemaining: sim.snapshot.hamsterballExpert!.arenaFanRemaining,
      hidden: bodies.every(
        (b) =>
          sim.snapshot.hamsterballExpert!.poses[b.index]!.position.y ===
          b.origin.y - 12.5,
      ),
      players: sim.snapshot.players.length,
      cameras: view.scene.activeCameras!.length,
    };
  });
  await page.screenshot({ path: '/tmp/mm-expert-arena.png' });
  expect(result).toMatchObject({
    fans: 4,
    blades: 4,
    openingRemaining: 1000,
    beforeActivation: 0,
    starts: 1,
    risen: 1,
    resetDelay: 1128,
    resetRemaining: 1000,
    hidden: true,
    players: 2,
    cameras: 1,
  });
  expect(result.moved).toBeGreaterThan(0.05);
  expect(result.windFinalLife).toBe('active');
  expect(result.speedAfter).toBeLessThan(result.speedBefore);
  expect(Math.hypot(result.velocity.x, result.velocity.z)).toBeLessThan(1);
  await page.screenshot({ path: '/tmp/mm-expert-arena.png' });
  expect(errors).toEqual([]);
});

test('the fifth Arena button stays reachable by scrolling the course menu on a small viewport', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Arena-Expert.MESHWORLD',
      )
    ).ok(),
    'Requires local native assets',
  );
  await page.setViewportSize({ width: 360, height: 500 });
  await page.addInitScript(() =>
    localStorage.setItem(
      'chachaball.progress.v1',
      JSON.stringify({
        version: 1,
        difficulty: 'normal',
        dizzyArenaUnlocked: false,
        expertArenaUnlocked: true,
      }),
    ),
  );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  const button = page.locator('#btn-hb-expert-arena');
  await button.scrollIntoViewIfNeeded();
  const bounds = await button.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(500);
  await button.click();
  await expect(page.locator('#hud-level-label')).toContainText('EXPERT ARENA');
});
