import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { createTowerChomper } from './createTowerChomper';
import { emptyWorldFixture } from './hamsterballTestFixtures';

it('shares original geometry between the two native draws, updates their poses and disposes with the scene', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    base = emptyWorldFixture(),
    casters: Mesh[] = [];
  const source = {
    positions: base.positions,
    normals: base.normals,
    uvs: base.uvs,
    batches: base.batches,
  };
  const update = createTowerChomper(
    scene,
    {
      ...base,
      chomperMesh: source,
      markers: [
        {
          name: 'CHOMPER',
          position: { x: 10, y: 20, z: 30 },
          rotation: { x: 0, y: 0, z: 0 },
          materials: [],
        },
      ],
    },
    () => {
      throw new Error('Untextured fixture');
    },
    (mesh) => casters.push(mesh),
  );
  update({ angle: -0.4, height: 1.5 });
  const left = scene.getMeshByName('hb-chomper-left-0') as Mesh,
    right = scene.getMeshByName('hb-chomper-right-0') as Mesh;
  const leftRoot = scene.getTransformNodeByName('hb-chomper-left')!,
    rightRoot = scene.getTransformNodeByName('hb-chomper-right')!;
  expect(left.parent).toBe(leftRoot);
  expect(right.parent).toBe(rightRoot);
  expect(left.geometry).toBe(right.geometry);
  expect(left.material).toBe(right.material);
  expect(casters).toEqual([left, right]);
  expect(leftRoot.position.asArray()).toEqual([10, 21, 30]);
  expect(rightRoot.position.asArray()).toEqual([9.125, 21, 30]);
  expect(left.rotation.z).toBe(-0.4);
  expect(right.rotation.z).toBe(-0.4);
  expect(rightRoot.rotation.y).toBe(Math.PI);
  expect(left.scaling.x).toBeCloseTo(1.15);
  update(undefined);
  expect(left.rotation.z).toBe(0);
  expect(leftRoot.position.y).toBe(19.5);
  scene.dispose();
  expect(scene.meshes).toHaveLength(0);
  expect(scene.materials).toHaveLength(0);
  engine.dispose();
});
it('does not allocate Chomper resources in other courses or when no mesh is supplied', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    base = emptyWorldFixture();
  const texture = () => {
      throw new Error('No texture expected');
    },
    shadow = () => {
      throw new Error('No shadow expected');
    };
  createTowerChomper(scene, base, texture, shadow)(undefined);
  createTowerChomper(
    scene,
    { ...base, chomperMesh: base },
    texture,
    shadow,
  )({ angle: 0, height: 1 });
  expect(scene.meshes).toHaveLength(0);
  expect(scene.transformNodes).toHaveLength(0);
  scene.dispose();
  engine.dispose();
});
