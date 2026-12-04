import { expect, test } from '@playwright/test';
import type { HamsterballSceneView } from '../../src/remaster/hamsterball/createHamsterballScene';
import type { createHamsterballSimulation } from '../../src/remaster/hamsterball/createHamsterballSimulation';
import type { ParsedMeshWorld } from '../../src/remaster/hamsterball/parseMeshWorld';

for (const section of ['approach', 'exit'] as const)
  test(`Neon ${section} preserves untextured overlays in the actual GPU image`, async ({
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
    for (const [name, capture] of [
      ['createHamsterballScene', 'window.overlayView=value'],
      [
        'createHamsterballSimulation',
        'window.overlayTest={sim:value,world:args[0]}',
      ],
    ])
      await page.route(
        `**/src/remaster/hamsterball/${name}.ts*`,
        async (route) => {
          const response = await route.fetch();
          const spawn =
            section === 'approach'
              ? '{x:25.7,y:-31.30,z:-34.5}'
              : '{x:29.036007690429688,y:-42.78337097167969,z:-45.99653930664063}';
          const body =
            (await response.text()).replace(
              `export function ${name}(`,
              `function ${name}Actual(`,
            ) +
            `\nexport function ${name}(...args){${name === 'createHamsterballSimulation' ? `args[0]={...args[0],spawn1P:${spawn}};` : ''}const value=${name}Actual(...args);${capture};return value;}`;
          await route.fulfill({ response, body });
        },
      );
    await page.goto('/remaster.html');
    await expect(page.locator('.hb-course-row')).toHaveCount(8);
    await page.locator('#btn-hamsterball-menu').click();
    await page
      .locator('.hb-course-row')
      .filter({ hasText: 'Neon Race' })
      .getByRole('button', { name: '1P', exact: true })
      .click();
    await page.waitForFunction(() =>
      (
        window as unknown as { overlayView: HamsterballSceneView }
      ).overlayView?.scene.isReady(),
    );
    await page.keyboard.press('Space');
    await expect(page.locator('#hud-status')).toHaveText('PLAYING');
    await page.keyboard.press('s');
    const result = await page.evaluate(async (section) => {
      const { overlayView: view, overlayTest: h } = window as unknown as {
        overlayView: HamsterballSceneView;
        overlayTest: {
          sim: ReturnType<typeof createHamsterballSimulation>;
          world: ParsedMeshWorld;
        };
      };
      const scene = view.scene,
        engine = scene.getEngine();
      engine.stopRenderLoop();
      h.sim.setTimerFrozen(true);
      view.sync(h.sim.snapshot, 1 / 60);
      scene.render();
      const width = engine.getRenderWidth(),
        height = engine.getRenderHeight();
      async function yellowAt(point: readonly number[]) {
        const m = scene.getTransformMatrix().m;
        const [x, y, z] = point as [number, number, number];
        const rw = x * m[3]! + y * m[7]! + z * m[11]! + m[15]!;
        const sx = Math.round(
          (((x * m[0]! + y * m[4]! + z * m[8]! + m[12]!) / rw) * 0.5 + 0.5) *
            width,
        );
        const sy = Math.round(
          (((x * m[1]! + y * m[5]! + z * m[9]! + m[13]!) / rw) * 0.5 + 0.5) *
            height,
        );
        if (sx < 2 || sx >= width - 2 || sy < 2 || sy >= height - 2)
          return false;
        const raw = (await engine.readPixels(sx - 1, sy - 1, 3, 3))!;
        const data = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
        for (let i = 0; i < data.length; i += 4)
          if (data[i]! > 160 && data[i + 1]! > 150 && data[i + 2]! < 40)
            return true;
        return false;
      }
      const point = (index: number) =>
        Array.from(h.world.positions.slice(index * 3, index * 3 + 3));
      const lights: number[][] = [];
      for (const batch of h.world.batches.filter(
        (b) => b.name === 'T:FLOORLIGHTS',
      ))
        for (let i = 0; i < batch.indices.length; i += 6) {
          const ids = batch.indices.slice(i, i + 6);
          const center = [0, 1, 2].map(
            (axis) =>
              ids.reduce((s, index) => s + point(index)[axis]!, 0) / ids.length,
          );
          if (center[1]! > -31.32 && center[1]! < -31.3) lights.push(center);
        }
      const visibleLights =
        section === 'approach' ? await Promise.all(lights.map(yellowAt)) : [];
      const rim = h.world.batches.find((b) => b.name === 'T:TUBETOP')!;
      const rimSamples: number[][] = [];
      const centerX = 30.54306411743164,
        centerZ = -39.87077713012695;
      for (let i = 0; i < rim.indices.length; i += 3) {
        const vertices = rim.indices.slice(i, i + 3).map(point);
        const outer = vertices.filter(
          (v) => Math.hypot(v[0]! - centerX, v[2]! - centerZ) > 1.4,
        );
        const inner = vertices.filter(
          (v) => Math.hypot(v[0]! - centerX, v[2]! - centerZ) < 1.1,
        );
        if (outer.length === 2 && inner.length === 1)
          rimSamples.push(
            [0, 1, 2].map(
              (axis) =>
                outer[0]![axis]! * 0.48 +
                outer[1]![axis]! * 0.48 +
                inner[0]![axis]! * 0.04,
            ),
          );
      }
      const visibleRim =
        section === 'approach'
          ? await Promise.all(rimSamples.map(yellowAt))
          : [];
      const stableStrip: boolean[] = [];
      if (section === 'exit') {
        const camera = scene.activeCamera!;
        for (let frame = 0; frame < 24; frame++) {
          camera.position.x += frame % 2 === 0 ? 0.01 : -0.01;
          scene.render();
          stableStrip.push(
            await yellowAt([
              19.266324996948242, -43.81134796142578, -45.88583946228027,
            ]),
          );
        }
      }
      return { visibleLights, visibleRim, stableStrip };
    }, section);
    await page.screenshot({ path: `/tmp/mm-neon-overlays-${section}.png` });
    await test.info().attach('neon-overlay-pixels', {
      body: JSON.stringify(result),
      contentType: 'application/json',
    });
    if (section === 'approach') {
      expect(result.visibleLights).toHaveLength(8);
      expect(result.visibleLights.every(Boolean)).toBe(true);
      expect(result.visibleRim).toHaveLength(18);
      expect(result.visibleRim.every(Boolean)).toBe(true);
    } else {
      expect(result.stableStrip).toHaveLength(24);
      expect(result.stableStrip.every(Boolean)).toBe(true);
    }
    expect(errors).toEqual([]);
  });
