import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { ParsedMeshWorld } from './parseMeshWorld';
import type { TowerChomperPose } from './hamsterballTowerChomper';
import { createNativeMeshes } from './createNativeMesh';

/** Native render-only mesh, drawn twice. Scene owns shared buffers/materials and nodes. */
export function createTowerChomper(
  scene: Scene,
  world: ParsedMeshWorld,
  getTexture: (name: string, decal: boolean) => Texture,
  addShadowCaster: (mesh: Mesh) => void,
): (pose: TowerChomperPose | undefined) => void {
  const marker = world.markers.find((m) => m.name.toUpperCase() === 'CHOMPER');
  if (!world.chomperMesh || !marker) return () => {};
  const roots = [
    new TransformNode('hb-chomper-left', scene),
    new TransformNode('hb-chomper-right', scene),
  ];
  const first = createNativeMeshes(
    scene,
    'hb-chomper-left',
    world.chomperMesh,
    getTexture,
  );
  const second = first.map((mesh, index) =>
    mesh.clone(`hb-chomper-right-${index}`, roots[1]!, true),
  );
  roots[1]!.rotation.y = Math.PI;
  for (const [side, meshes] of [first, second].entries())
    for (const mesh of meshes) {
      mesh.parent = roots[side]!;
      mesh.scaling.setAll(Math.fround(1.15));
      mesh.receiveShadows = true;
      addShadowCaster(mesh);
    }
  return (pose) => {
    const angle = pose?.angle ?? 0,
      height = pose?.height ?? 0;
    for (const [side, root] of roots.entries())
      root.position.set(
        marker.position.x - (side === 1 ? 0.875 : 0),
        marker.position.y - 0.5 + height,
        marker.position.z,
      );
    for (const mesh of first) mesh.rotation.z = angle;
    for (const mesh of second) mesh.rotation.z = angle;
  };
}
