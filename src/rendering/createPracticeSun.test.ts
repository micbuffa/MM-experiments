import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import {
  intermediateSunDirection,
  practiceSunDirection,
  setShadowGeneratorRefresh,
} from './createPracticeSun';
import {
  arcadeHeightScale,
  projectPracticePoint,
} from '../game/modern/practiceProjection';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

describe('shadow map refresh scheduling', () => {
  it('can reduce animated shadow updates to half the render rate', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const light = new DirectionalLight(
      'test-key',
      new Vector3(0, -1, 0),
      scene,
    );
    const shadows = new ShadowGenerator(256, light);
    try {
      setShadowGeneratorRefresh(shadows, 'half-rate');
      expect(shadows.getShadowMap()?.refreshRate).toBe(2);
      setShadowGeneratorRefresh(shadows, 'every-frame');
      expect(shadows.getShadowMap()?.refreshRate).toBe(
        RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYFRAME,
      );
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});

it('keeps the rightward azimuth and shortens the six-pixel rail shadow', () => {
  const ray = practiceSunDirection();
  const distance = (6 * arcadeHeightScale) / -ray.y;
  const railTop = projectPracticePoint(0, 0, 0x4006);
  const shadowTip = projectPracticePoint(
    ray.x * distance,
    ray.z * distance,
    0x4000,
  );
  expect(shadowTip.x - railTop.x).toBeCloseTo(15, 0);
  expect(shadowTip.y - railTop.y).toBeCloseTo(4, 0);
  expect(ray.length()).toBeCloseTo(1);
});

it('projects the Intermediate Race apex onto the measured shadow tip', () => {
  const ray = intermediateSunDirection();
  const floor = 16264;
  const apex = projectPracticePoint(360, 360, floor + 34);
  const distance = (34 * arcadeHeightScale) / -ray.y;
  const projected = projectPracticePoint(
    360 + ray.x * distance,
    360 + ray.z * distance,
    floor,
  );
  expect(projected.x).toBeCloseTo(apex.x + 79);
  expect(projected.y).toBeCloseTo(apex.y + 19);
  expect(ray.length()).toBeCloseTo(1);
});
