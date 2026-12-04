import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { NeonLightFalloff } from './hamsterballNeonRendering';

it('keeps the Neon shader scoped to its material and owned by scene disposal', () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const neon = new StandardMaterial('neon', scene);
  const ordinary = new StandardMaterial('ordinary', scene);
  const plugin = new NeonLightFalloff(neon);
  expect(neon.pluginManager!.getPlugin('NeonLightFalloff')).toBe(plugin);
  expect(ordinary.pluginManager?.getPlugin('NeonLightFalloff')).toBeFalsy();
  expect(plugin.getClassName()).toBe('NeonLightFalloff');
  expect(plugin.getCustomCode('vertex')).toBeNull();
  expect(plugin.getCustomCode('fragment')).not.toBeNull();
  scene.dispose();
  expect(scene.materials).toHaveLength(0);
  expect(scene.lights).toHaveLength(0);
  engine.dispose();
});
