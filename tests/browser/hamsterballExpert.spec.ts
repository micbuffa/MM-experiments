import type * as ExpertModule from '../../src/remaster/hamsterball/createExpertMechanisms';
import type { RemasterEvent } from '../../src/remaster/engine/remasterSimulation';
import { expect, test } from '@playwright/test';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type * as CatalogModule from '../../src/remaster/hamsterball/hamsterballCatalog';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';
import type {
  HavokHamsterballBackend,
  HamsterballMovingProp,
} from '../../src/remaster/hamsterball/createHamsterballPhysics';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';

for (const hz of [30, 60, 120])
  test(`Expert final ramp lands across the gap at ${hz}Hz without an added impulse`, async ({
    page,
  }) => {
    test.skip(
      !(
        await page.request.get(
          '/__local-roms/hamsterball/Levels/Level5.MESHWORLD',
        )
      ).ok(),
      'Requires local native assets',
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const [file, capture] of [
      [
        'createHamsterballPhysics',
        'window.expertPhysics=value;window.expertWorld=args[1];window.expertProps=args[3]',
      ],
      ['createHamsterballScene', 'window.expertView=value'],
    ])
      await page.route(
        `**/src/remaster/hamsterball/${file}.ts*`,
        async (route) => {
          const response = await route.fetch();
          await route.fulfill({
            response,
            body:
              (await response.text()).replace(
                `export ${file === 'createHamsterballPhysics' ? 'async ' : ''}function ${file}(`,
                `${file === 'createHamsterballPhysics' ? 'async ' : ''}function ${file}Actual(`,
              ) +
              `\nexport ${file === 'createHamsterballPhysics' ? 'async ' : ''}function ${file}(...args){const value=${file === 'createHamsterballPhysics' ? 'await ' : ''}${file}Actual(...args);${capture};return value;}`,
          });
        },
      );
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: 'Expert Race' })
      .getByRole('button', { name: '1P', exact: true })
      .click();
    await expect(page.locator('#hud-level-label')).toContainText('EXPERT RACE');
    await page.keyboard.press('Space');
    const result = await page.evaluate(async (hz) => {
      const h = window as unknown as {
        expertPhysics: HavokHamsterballBackend;
        expertWorld: ParsedMeshWorld;
        expertView: HamsterballSceneView;
        expertProps: HamsterballMovingProp[];
      };
      const w = h.expertWorld,
        physics = h.expertPhysics;
      function floor(x: number, z: number) {
        let y = -Infinity;
        for (const b of w.batches) {
          if (b.noCollide) continue;
          for (let n = 0; n < b.indices.length; n += 3) {
            const ids = b.indices.slice(n, n + 3),
              a = ids.map((i) => ({
                x: w.positions[i * 3]!,
                y: w.positions[i * 3 + 1]!,
                z: w.positions[i * 3 + 2]!,
              }));
            const [p, q, r] = a as [
              (typeof a)[0],
              (typeof a)[0],
              (typeof a)[0],
            ];
            const d =
              (q!.z - r!.z) * (p!.x - r!.x) + (r!.x - q!.x) * (p!.z - r!.z);
            if (Math.abs(d) < 1e-8) continue;
            const u =
                ((q!.z - r!.z) * (x - r!.x) + (r!.x - q!.x) * (z - r!.z)) / d,
              v = ((r!.z - p!.z) * (x - r!.x) + (p!.x - r!.x) * (z - r!.z)) / d;
            if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001)
              y = Math.max(y, u * p!.y + v * q!.y + (1 - u - v) * r!.y);
          }
        }
        return y;
      }
      const heights = Array.from({ length: 71 }, (_, i) => ({
        z: -100 - i,
        y: floor(120, -100 - i),
      }));
      const samples = [];
      if (!Number.isFinite(floor(120, -100)))
        throw new Error('Invalid ramp fixture');
      h.expertView.scene.getEngine().stopRenderLoop();
      const { createHamsterballSimulation: createSim } = (await import(
        '/src/remaster/hamsterball/createHamsterballSimulation.ts'.toString()
      )) as { createHamsterballSimulation: typeof createHamsterballSimulation };
      const { getHamsterballCourse } = (await import(
        '/src/remaster/hamsterball/hamsterballCatalog.ts'.toString()
      )) as typeof CatalogModule;
      const sim = createSim(
        { ...w, spawn1P: { x: 120, y: floor(120, -100), z: -100 } },
        { ...getHamsterballCourse(8)!, difficulty: 'normal' },
        physics,
        false,
        [0, 0],
        () => 0.5,
        h.expertProps,
      );
      sim.skipOpening();
      const events: string[] = [];
      let airborne = false,
        landed = false;
      for (let n = 0; n < hz * 10; n++) {
        const before = physics.readMarble(0);
        const snap = sim.step(1 / hz, [
          {
            x: Math.max(
              -1,
              Math.min(
                1,
                (120 - before.position.x) * 2 - before.velocity.x * 0.35,
              ),
            ),
            z: -1,
          },
        ]);
        const p = snap.players[0]!;
        events.push(
          ...snap.events.map((e) =>
            e.type === 'hamsterballSfx' ? e.sound : e.type,
          ),
        );
        h.expertView.sync(snap, 1 / hz);
        if (p.position.z < -135 && !p.grounded) airborne = true;
        samples.push({
          tick: n,
          position: p.position,
          velocity: p.velocity,
          grounded: p.grounded,
          life: p.life,
        });
        if (
          airborne &&
          p.position.z < -148 &&
          p.grounded &&
          p.life === 'active'
        ) {
          landed = true;
          break;
        }
        if (p.life !== 'active' || p.position.y < -150) break;
      }
      h.expertView.scene.render();
      return { heights, samples, airborne, landed, events };
    }, hz);
    await test.info().attach(`expert-final-jump-${hz}Hz.json`, {
      body: JSON.stringify(result),
      contentType: 'application/json',
    });
    await page.screenshot({ path: `/tmp/mm-expert-final-jump-${hz}Hz.png` });
    expect(result.landed, JSON.stringify(result.samples.slice(-5))).toBe(true);
    expect(result.airborne).toBe(true);
    expect(result.events).not.toContain('shatter');
    expect(result.events).not.toContain('fall');
    expect(result.events).toContain('Fwing');
    expect(errors).toEqual([]);
  });

test('Expert native fans, both saws, cut bridges, hammer, judges and bell share real render/collision poses and reset', async ({
  page,
}) => {
  test.skip(
    !(
      await page.request.get(
        '/__local-roms/hamsterball/Levels/Level5.MESHWORLD',
      )
    ).ok(),
    'Requires local native assets',
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [file, capture] of [
    [
      'createHamsterballSimulation',
      'window.expertSim=value;window.expertWorld=args[0];window.expertPhysics=args[2];window.expertProps=args[6]',
    ],
    ['createHamsterballScene', 'window.expertView=value'],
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
            `\nexport function ${file}(...args){const value=${file}Actual(...args);${capture};return value;}`,
        });
      },
    );
  await page.goto('/remaster.html');
  await expect(page.locator('.hb-course-row')).toHaveCount(8);
  await page.locator('#btn-hamsterball-menu').click();
  await page
    .locator('.hb-course-row')
    .filter({ hasText: 'Expert Race' })
    .getByRole('button', { name: '1P', exact: true })
    .click();
  await expect(page.locator('#hud-level-label')).toContainText('EXPERT RACE');
  await page.keyboard.press('Space');
  const result = await page.evaluate(async () => {
    const h = window as unknown as {
      expertSim: ReturnType<typeof createHamsterballSimulation>;
      expertView: HamsterballSceneView;
      expertPhysics: HavokHamsterballBackend;
      expertWorld: ParsedMeshWorld;
      expertProps: HamsterballMovingProp[];
    };
    h.expertView.scene.getEngine().stopRenderLoop();
    const { createExpertMechanisms } = (await import(
      '/src/remaster/hamsterball/createExpertMechanisms.ts'.toString()
    )) as typeof ExpertModule;
    const controller = createExpertMechanisms(
      h.expertWorld,
      h.expertProps,
      () => 0.5,
      false,
    );
    controller.reset();
    const fan = h.expertProps.find((p) => p.motion === 'expertFanBody')!;
    const player = {
      id: 1 as const,
      position: {
        x: fan.origin.x - 3 * Math.cos(fan.yaw ?? 0),
        y: fan.origin.y,
        z: fan.origin.z + 3 * Math.sin(fan.yaw ?? 0),
      },
      velocity: { x: 0, y: 0, z: 0 },
      life: 'active',
      collisionRadius: 0.675,
    };
    const events: RemasterEvent[] = [];
    const trigger = (name: string) => {
      const batch = h.expertWorld.batches.find((b) => b.name === name)!;
      const points = batch.indices.slice(0, 3).map((i) => ({
        x: h.expertWorld.positions[i * 3]!,
        y: h.expertWorld.positions[i * 3 + 1]!,
        z: h.expertWorld.positions[i * 3 + 2]!,
      }));
      controller.contact(
        player,
        {
          x: points.reduce((n, p) => n + p.x, 0) / 3,
          y: points.reduce((n, p) => n + p.y, 0) / 3,
          z: points.reduce((n, p) => n + p.z, 0) / 3,
        },
        events,
      );
    };
    for (const name of [
      'E:CALLHAMMER',
      'E:HAMMERCHASE',
      'E:ALERTSAW1',
      'E:ACTIVATESAW1',
      'E:ALERTSAW2',
      'E:ACTIVATESAW2',
      'E:ALERTJUDGES',
      'E:SCORE9',
      'E:BELL',
    ])
      trigger(name);
    controller.tick([player], h.expertPhysics, events);
    h.expertPhysics.step(0.011);
    const bellIndex = h.expertProps.findIndex((p) => p.motion === 'expertBell');
    const bellMoved = controller.snapshot().poses[bellIndex]!.pitch !== 0;
    const windDistance = Math.hypot(
      player.position.x - (fan.origin.x - 3 * Math.cos(fan.yaw ?? 0)),
      player.position.z - (fan.origin.z + 3 * Math.sin(fan.yaw ?? 0)),
    );
    player.position = { x: 0, y: 0, z: 0 };
    for (let n = 1; n < 220; n++) {
      controller.tick([player], h.expertPhysics, events);
      h.expertPhysics.step(0.011);
    }
    const snapshot = {
      ...h.expertSim.snapshot,
      hamsterballExpert: controller.snapshot(),
    };
    h.expertView.sync(snapshot, 0.011);
    const bridges = h.expertProps.flatMap((p, index) =>
      p.motion === 'expertBridge'
        ? [
            {
              index,
              origin: p.origin,
              pose: controller.snapshot().poses[index]!,
            },
          ]
        : [],
    );
    const fallen = bridges.filter((b) => b.pose.position.y < b.origin.y - 1);
    const aligned = fallen.every((b) => {
      const root = h.expertView.scene.getTransformNodeByName(
        `hb-prop-${b.index}`,
      )!;
      const collider = h.expertView.scene.getMeshByName(
        `hb-moving-prop-col-${b.index}`,
      )!;
      return Math.abs(root.position.y - collider.position.y) < 0.001;
    });
    const judgeCards = h.expertView.scene.meshes.filter(
      (m) => m.name.startsWith('hb-expert-judge-score-') && m.isEnabled(),
    ).length;
    controller.reset();
    h.expertPhysics.resetHamsterballProps?.();
    h.expertView.sync(
      { ...h.expertSim.snapshot, hamsterballExpert: controller.snapshot() },
      0.011,
    );
    const reset = bridges.every(
      (b) =>
        h.expertView.scene.getTransformNodeByName(`hb-prop-${b.index}`)!
          .position.y === b.origin.y,
    );
    return {
      fans: h.expertProps.filter((p) => p.motion === 'expertFanBody').length,
      saws: h.expertProps.filter((p) => p.motion === 'expertSaw').length,
      cutSounds: events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'SawCut',
      ).length,
      bridgeSounds: events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'BreakBridge',
      ).length,
      hammerSounds: events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Thwomp',
      ).length,
      fallen: fallen.length,
      aligned,
      bellMoved,
      windDistance,
      judgeCards,
      reset,
    };
  });
  expect(result).toMatchObject({
    fans: 6,
    saws: 2,
    cutSounds: 2,
    bridgeSounds: 2,
    fallen: 2,
    aligned: true,
    bellMoved: true,
    judgeCards: 5,
    reset: true,
  });
  expect(result.windDistance).toBeGreaterThan(0);
  expect(result.hammerSounds).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
