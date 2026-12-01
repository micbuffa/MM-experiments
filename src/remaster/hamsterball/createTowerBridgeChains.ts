import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { MeshWorldGeometry } from './parseMeshWorld';
import type { HamsterballNativeProp } from './hamsterballLevel3';
import { createNativeMeshes } from './createNativeMesh';
import { towerChainPoint } from './hamsterballTowerMechanisms';

/** Scene owns shared source geometry/material and cloned links; no observer or timer. */
export function createTowerBridgeChains(
  scene: Scene,
  props: readonly HamsterballNativeProp[],
  source: MeshWorldGeometry | undefined,
  getTexture: (name: string, decal: boolean) => Texture,
): (angles: readonly number[]) => void {
  const bridges = props
    .map((prop, index) => ({ prop, index }))
    .filter(({ prop }) => prop.motion === 'towerDrawbridge');
  if (!source || !bridges.length) return () => {};
  // The original YellowLink is a camera-facing ring. Convert its XZ plane to XY.
  const positions = new Float32Array(source.positions.length),
    normals = new Float32Array(source.normals.length);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = source.positions[i]!;
    positions[i + 1] = source.positions[i + 2]!;
    positions[i + 2] = 0;
    normals[i + 2] = -1;
  }
  const templates = createNativeMeshes(
    scene,
    'hb-tower-chain-source',
    { ...source, positions, normals },
    getTexture,
    true,
  );
  for (const template of templates) {
    template.billboardMode = Mesh.BILLBOARDMODE_ALL;
    template.setEnabled(false);
  }
  const chains = bridges.flatMap(({ prop, index }) =>
    [1, 2].flatMap((side) => {
      const from = prop.world.markers.find(
        (m) => m.name === `Chain${side}Wall`,
      )?.position;
      const to = prop.world.markers.find(
        (m) => m.name === `Chain${side}Bridge`,
      )?.position;
      if (!from || !to) return [];
      const links = Array.from({ length: 24 }, (_, n) =>
        templates.map((template, b) => {
          const mesh = template.clone(
            `hb-tower-chain-${index}-${side}-${n}-${b}`,
            null,
            true,
          );
          mesh.setEnabled(true);
          mesh.isPickable = false;
          return mesh;
        }),
      );
      return [{ prop, index, from, to, links }];
    }),
  );
  return (angles) => {
    for (const chain of chains) {
      const angle = angles[chain.index] ?? Math.PI / 2,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const to = {
        x: c * chain.to.x - s * chain.to.y,
        y: s * chain.to.x + c * chain.to.y,
        z: chain.to.z,
      };
      const count = Math.min(
        chain.links.length,
        Math.ceil(
          Math.hypot(
            to.x - chain.from.x,
            to.y - chain.from.y,
            to.z - chain.from.z,
          ) / 0.5,
        ) + 1,
      );
      const yaw = chain.prop.yaw ?? 0,
        cy = Math.cos(yaw),
        sy = Math.sin(yaw);
      for (let n = 0; n < chain.links.length; n++) {
        const visible = n < count;
        for (const mesh of chain.links[n]!) mesh.setEnabled(visible);
        if (!visible) continue;
        const p = towerChainPoint(chain.from, to, n, count);
        for (const mesh of chain.links[n]!)
          mesh.position.set(
            chain.prop.origin.x + cy * p.x + sy * p.z,
            chain.prop.origin.y + p.y,
            chain.prop.origin.z - sy * p.x + cy * p.z,
          );
      }
    }
  };
}
