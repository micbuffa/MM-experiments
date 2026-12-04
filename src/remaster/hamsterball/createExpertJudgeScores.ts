import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { HamsterballNativeProp } from './hamsterballLevel3';
import type { RemasterSnapshot } from '../engine/remasterSimulation';

/** Scene-owned score cards; simulation owns randomized native judge marks. */
export function createExpertJudgeScores(
  scene: Scene,
  props: readonly HamsterballNativeProp[],
) {
  const cards = props.flatMap((prop, index) => {
    if (prop.motion !== 'expertJudge') return [];
    const mesh = CreatePlane(
      `hb-expert-judge-score-${index}`,
      { width: 1.2, height: 0.65 },
      scene,
    );
    mesh.isPickable = false;
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const texture = new DynamicTexture(
      `${mesh.name}-text`,
      { width: 128, height: 64 },
      scene,
      false,
    );
    texture.hasAlpha = true;
    const material = new StandardMaterial(`${mesh.name}-mat`, scene);
    material.diffuseTexture = texture;
    material.opacityTexture = texture;
    material.emissiveColor.set(1, 1, 1);
    material.disableLighting = true;
    material.backFaceCulling = false;
    mesh.material = material;
    mesh.setEnabled(false);
    return [{ mesh, texture, index, score: NaN }];
  });
  return (snapshot: RemasterSnapshot) => {
    for (const card of cards) {
      const judge = snapshot.hamsterballExpert?.judges.find(
        (j) => j.index === card.index,
      );
      const pose = snapshot.hamsterballExpert?.poses[card.index];
      card.mesh.setEnabled(judge?.visible === true && !!pose);
      if (!judge || !pose) continue;
      card.mesh.position.set(
        pose.position.x,
        pose.position.y + 2,
        pose.position.z,
      );
      if (judge.score !== card.score) {
        card.score = judge.score;
        card.texture.drawText(
          String(judge.score),
          null,
          47,
          'bold 48px sans-serif',
          'white',
          'transparent',
          true,
          true,
        );
      }
    }
  };
}
