import { chaChaCelebration } from './hamsterballCamera';
import { createNativeMeshes } from './createNativeMesh';
import type { MeshWorldGeometry } from './parseMeshWorld';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { marbleRadius } from '../../rendering/createPracticeMarble';
import type { RemasterPlayerState } from '../engine/remasterSimulation';

export const CHACHABALL_VISUAL_RADIUS = marbleRadius * 1.38;

export interface ChaChaBallRig {
  readonly root: TransformNode;
  readonly shadowMeshes: readonly AbstractMesh[];
  sync(
    player: RemasterPlayerState | undefined,
    dtSeconds: number,
    introduction?: boolean,
    introductionProgress?: number,
    introductionYaw?: number,
  ): void;
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Builds the transparent ChaChaBall crystal sphere with an articulated,
 * standing red-haired boy inside who places both hands on the inner wall
 * and walks/runs in the movement direction to roll the ball.
 */
export function createChaChaBall(
  scene: Scene,
  name: string,
  secondPlayer: boolean,
  coating?: {
    readonly geometry: MeshWorldGeometry;
    readonly getTexture: (name: string, decal: boolean) => Texture;
  },
  arena = false,
): ChaChaBallRig {
  const r = CHACHABALL_VISUAL_RADIUS;
  const root = new TransformNode(name, scene);

  // 1) Outer transparent rolling crystal shell + subtle plastic seams so rolling is unmistakable
  const shellPivot = new TransformNode(`${name}-shell-pivot`, scene);
  shellPivot.parent = root;
  shellPivot.rotationQuaternion = Quaternion.Identity();

  const shellMat = new StandardMaterial(`${name}-shell-mat`, scene);
  shellMat.diffuseColor = secondPlayer
    ? new Color3(1.0, 0.82, 0.88)
    : new Color3(0.82, 0.94, 1.0);
  shellMat.emissiveColor = secondPlayer
    ? new Color3(0.14, 0.05, 0.08)
    : new Color3(0.05, 0.11, 0.16);
  if (arena) {
    shellMat.diffuseColor.set(
      secondPlayer ? 0.2 : 0.95,
      secondPlayer ? 0.6 : 0.98,
      1,
    );
    shellMat.emissiveColor.set(0.03, 0.08, 0.1);
  }
  shellMat.specularColor = new Color3(1.0, 1.0, 1.0);
  shellMat.specularPower = 96;
  shellMat.alpha = 0.24;
  shellMat.backFaceCulling = true;

  const shell = CreateSphere(
    `${name}-shell`,
    { diameter: r * 2, segments: 24 },
    scene,
  );
  shell.parent = shellPivot;
  shell.material = shellMat;
  shell.isPickable = false;

  const seamMat = new StandardMaterial(`${name}-seam-mat`, scene);
  seamMat.diffuseColor = secondPlayer
    ? new Color3(1.0, 0.55, 0.72)
    : new Color3(0.55, 0.85, 1.0);
  seamMat.emissiveColor = secondPlayer
    ? new Color3(0.28, 0.08, 0.15)
    : new Color3(0.08, 0.2, 0.32);
  seamMat.alpha = 0.42;

  const ringA = CreateTorus(
    `${name}-ring-a`,
    { diameter: r * 1.98, thickness: r * 0.045, tessellation: 28 },
    scene,
  );
  ringA.parent = shellPivot;
  ringA.material = seamMat;
  ringA.isPickable = false;

  const ringB = CreateTorus(
    `${name}-ring-b`,
    { diameter: r * 1.98, thickness: r * 0.045, tessellation: 28 },
    scene,
  );
  ringB.parent = shellPivot;
  ringB.rotation.x = Math.PI * 0.5;
  ringB.material = seamMat;
  ringB.isPickable = false;

  const tarMat = new StandardMaterial(`${name}-tar`, scene);
  tarMat.diffuseColor.set(0.045, 0.03, 0.01);
  tarMat.specularColor.set(0.15, 0.15, 0.15);
  const tarPatches: TransformNode[] = [];
  const patchForward = new Vector3(0, 0, -1),
    patchNormal = new Vector3();
  const createTarPatch = () => {
    const i = tarPatches.length;
    const patchRoot = new TransformNode(`${name}-tar-patch-${i}`, scene);
    patchRoot.parent = root;
    patchRoot.rotationQuaternion = Quaternion.Identity();
    patchRoot.setEnabled(false);
    tarPatches.push(patchRoot);
    if (coating) {
      for (const mesh of createNativeMeshes(
        scene,
        `${name}-original-tar-${i}`,
        coating.geometry,
        coating.getTexture,
        true,
      )) {
        mesh.parent = patchRoot;
        mesh.scaling.setAll(r / (25 * 0.025));
      }
    } else {
      const patch = CreateSphere(
        `${name}-tar-${i}`,
        { diameter: r * 0.65, segments: 8 },
        scene,
      );
      patch.parent = patchRoot;
      patch.position.z = -r * 0.96;
      patch.scaling.z = 0.08;
      patch.material = tarMat;
      patch.isPickable = false;
    }
  };

  // 2) Articulated red-haired boy standing inside the ball (+Z local = forward)
  const boyPivot = new TransformNode(`${name}-boy`, scene);
  boyPivot.parent = root;

  const skinMat = new StandardMaterial(`${name}-skin`, scene);
  skinMat.diffuseColor = new Color3(0.98, 0.8, 0.66);
  skinMat.specularColor = new Color3(0.18, 0.12, 0.1);

  const hairMat = new StandardMaterial(`${name}-hair`, scene);
  hairMat.diffuseColor = secondPlayer
    ? new Color3(0.33, 0.16, 0.065)
    : new Color3(0.9, 0.3, 0.07);
  hairMat.emissiveColor = secondPlayer
    ? new Color3(0.035, 0.015, 0)
    : new Color3(0.16, 0.04, 0.0);
  hairMat.specularColor = new Color3(0.6, 0.3, 0.15);

  const shirtMat = new StandardMaterial(`${name}-shirt`, scene);
  shirtMat.diffuseColor = secondPlayer
    ? new Color3(0.92, 0.22, 0.3)
    : new Color3(0.16, 0.52, 0.96);
  shirtMat.emissiveColor = secondPlayer
    ? new Color3(0.14, 0.02, 0.04)
    : new Color3(0.02, 0.08, 0.18);

  // Printed "ChaCha" jersey texture on BOTH front & back of the t-shirt!
  const chestMat = new StandardMaterial(`${name}-chest-mat`, scene);
  const jerseyTex = new DynamicTexture(
    `${name}-jersey-tex`,
    { width: 512, height: 256 },
    scene,
    true,
  );
  const jCtx = jerseyTex.getContext() as CanvasRenderingContext2D;
  jCtx.fillStyle = secondPlayer ? '#e8384c' : '#2684f5';
  jCtx.fillRect(0, 0, 512, 256);
  // Subtle sporty trim bands top & bottom
  jCtx.fillStyle = secondPlayer ? '#ffd2d8' : '#d6ebff';
  jCtx.fillRect(0, 0, 512, 22);
  jCtx.fillRect(0, 234, 512, 22);
  jCtx.font = 'bold 58px sans-serif';
  jCtx.textAlign = 'center';
  jCtx.textBaseline = 'middle';
  jCtx.lineWidth = 8;
  jCtx.strokeStyle = secondPlayer ? '#5c0e18' : '#0a295c';
  jCtx.fillStyle = '#ffffff';
  // Cylinder side wraps 0..512: front (+Z) at X=128, back (-Z) at X=384
  for (const cx of [128, 384]) {
    jCtx.strokeText(secondPlayer ? 'Dédé' : 'ChaCha', cx, 128);
    jCtx.fillText(secondPlayer ? 'Dédé' : 'ChaCha', cx, 128);
  }
  jerseyTex.update();
  // Babylon cylinder UVs mirror lettering from the front-facing camera.
  jerseyTex.uScale = -1;
  jerseyTex.uOffset = 1;
  chestMat.diffuseTexture = jerseyTex;
  chestMat.diffuseColor = new Color3(1, 1, 1);
  chestMat.emissiveColor = secondPlayer
    ? new Color3(0.18, 0.05, 0.07)
    : new Color3(0.06, 0.14, 0.26);
  chestMat.specularColor = new Color3(0.2, 0.2, 0.2);

  const shortsMat = new StandardMaterial(`${name}-shorts`, scene);
  shortsMat.diffuseColor = new Color3(0.15, 0.2, 0.36);

  const shoeMat = new StandardMaterial(`${name}-shoe`, scene);
  shoeMat.diffuseColor = new Color3(0.96, 0.96, 0.98);

  const eyeWhiteMat = new StandardMaterial(`${name}-eyew`, scene);
  eyeWhiteMat.diffuseColor = new Color3(1, 1, 1);
  eyeWhiteMat.emissiveColor = new Color3(0.3, 0.3, 0.3);

  const pupilMat = new StandardMaterial(`${name}-pupil`, scene);
  pupilMat.diffuseColor = new Color3(0.06, 0.08, 0.12);

  const shadowMeshes: AbstractMesh[] = [];
  const registerBodyPart = (m: AbstractMesh) => {
    m.isPickable = false;
    shadowMeshes.push(m);
  };

  // Scale boy proportionally to ball radius so feet touch bottom (-0.88*r) and hair clears top (+0.86*r)
  const pelvisY = -r * 0.26;

  // Torso pivot (leans forward while running)
  const torsoPivot = new TransformNode(`${name}-torso-pivot`, scene);
  torsoPivot.parent = boyPivot;
  torsoPivot.position.y = pelvisY;

  const hips = CreateBox(
    `${name}-hips`,
    { width: r * 0.42, height: r * 0.2, depth: r * 0.28 },
    scene,
  );
  hips.parent = torsoPivot;
  hips.position.y = r * 0.08;
  hips.material = shortsMat;
  registerBodyPart(hips);

  const chest = CreateCylinder(
    `${name}-chest`,
    {
      height: r * 0.44,
      diameterTop: r * 0.44,
      diameterBottom: r * 0.38,
      tessellation: 12,
    },
    scene,
  );
  chest.parent = torsoPivot;
  chest.position.y = r * 0.38;
  chest.material = chestMat;
  registerBodyPart(chest);

  // Head + bright ginger hair + expressive eyes
  const headPivot = new TransformNode(`${name}-head-pivot`, scene);
  headPivot.parent = torsoPivot;
  headPivot.position.y = r * 0.78;

  const head = CreateSphere(
    `${name}-head`,
    { diameter: r * 0.46, segments: 14 },
    scene,
  );
  head.parent = headPivot;
  head.material = skinMat;
  registerBodyPart(head);

  // Ginger hair cap + top tuft + front bangs so he's unmistakably red-haired from above!
  const hairCap = CreateSphere(
    `${name}-hair-cap`,
    { diameter: r * 0.5, segments: 12 },
    scene,
  );
  hairCap.parent = headPivot;
  hairCap.position.set(0, r * 0.07, -r * 0.04);
  hairCap.scaling.set(1.02, 0.88, 1.02);
  hairCap.material = hairMat;
  registerBodyPart(hairCap);

  const hairTuft = CreateSphere(
    `${name}-hair-tuft`,
    { diameter: r * 0.24, segments: 10 },
    scene,
  );
  hairTuft.parent = headPivot;
  hairTuft.position.set(0, r * 0.25, r * 0.06);
  hairTuft.scaling.set(1.15, 0.72, 1.25);
  hairTuft.material = hairMat;
  registerBodyPart(hairTuft);

  const hairBangL = CreateSphere(
    `${name}-hair-bang-l`,
    { diameter: r * 0.17, segments: 8 },
    scene,
  );
  hairBangL.parent = headPivot;
  hairBangL.position.set(-r * 0.14, r * 0.17, r * 0.14);
  hairBangL.material = hairMat;
  registerBodyPart(hairBangL);

  const hairBangR = CreateSphere(
    `${name}-hair-bang-r`,
    { diameter: r * 0.17, segments: 8 },
    scene,
  );
  hairBangR.parent = headPivot;
  hairBangR.position.set(r * 0.14, r * 0.17, r * 0.14);
  hairBangR.material = hairMat;
  registerBodyPart(hairBangR);

  // Eyes facing +Z
  for (const side of [-1, 1]) {
    const eye = CreateSphere(
      `${name}-eye-${side > 0 ? 'r' : 'l'}`,
      { diameter: r * 0.095, segments: 8 },
      scene,
    );
    eye.parent = headPivot;
    eye.position.set(side * r * 0.095, r * 0.02, r * 0.2);
    eye.material = eyeWhiteMat;
    eye.isPickable = false;

    const pupil = CreateSphere(
      `${name}-pupil-${side > 0 ? 'r' : 'l'}`,
      { diameter: r * 0.052, segments: 8 },
      scene,
    );
    pupil.parent = headPivot;
    pupil.position.set(side * r * 0.095, r * 0.02, r * 0.238);
    pupil.material = pupilMat;
    pupil.isPickable = false;
  }

  // Arms reaching forward (+Z) with hands pressing against the inner front wall
  const makeArm = (side: -1 | 1): TransformNode => {
    const pivot = new TransformNode(
      `${name}-arm-${side > 0 ? 'r' : 'l'}`,
      scene,
    );
    pivot.parent = torsoPivot;
    pivot.position.set(side * r * 0.26, r * 0.54, 0);

    const sleeve = CreateCylinder(
      `${name}-sleeve-${side > 0 ? 'r' : 'l'}`,
      { height: r * 0.24, diameter: r * 0.14, tessellation: 8 },
      scene,
    );
    sleeve.parent = pivot;
    sleeve.position.y = -r * 0.1;
    sleeve.material = shirtMat;
    registerBodyPart(sleeve);

    const forearm = CreateCylinder(
      `${name}-forearm-${side > 0 ? 'r' : 'l'}`,
      { height: r * 0.34, diameter: r * 0.11, tessellation: 8 },
      scene,
    );
    forearm.parent = pivot;
    forearm.position.y = -r * 0.34;
    forearm.material = skinMat;
    registerBodyPart(forearm);

    const hand = CreateSphere(
      `${name}-hand-${side > 0 ? 'r' : 'l'}`,
      { diameter: r * 0.15, segments: 8 },
      scene,
    );
    hand.parent = pivot;
    hand.position.y = -r * 0.52;
    hand.material = skinMat;
    registerBodyPart(hand);

    // Default pose: arms raised forward (~-1.25 rad around X points -Y toward +Z!)
    pivot.rotation.x = -1.25;
    pivot.rotation.z = side * 0.12;
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  // Legs with sneakers touching the inner floor of the ball
  const makeLeg = (side: -1 | 1): TransformNode => {
    const pivot = new TransformNode(
      `${name}-leg-${side > 0 ? 'r' : 'l'}`,
      scene,
    );
    pivot.parent = boyPivot;
    pivot.position.set(side * r * 0.12, pelvisY, 0);

    const thigh = CreateCylinder(
      `${name}-thigh-${side > 0 ? 'r' : 'l'}`,
      { height: r * 0.22, diameter: r * 0.15, tessellation: 8 },
      scene,
    );
    thigh.parent = pivot;
    thigh.position.y = -r * 0.11;
    thigh.material = shortsMat;
    registerBodyPart(thigh);

    const shin = CreateCylinder(
      `${name}-shin-${side > 0 ? 'r' : 'l'}`,
      { height: r * 0.26, diameter: r * 0.11, tessellation: 8 },
      scene,
    );
    shin.parent = pivot;
    shin.position.y = -r * 0.32;
    shin.material = skinMat;
    registerBodyPart(shin);

    const shoe = CreateBox(
      `${name}-shoe-${side > 0 ? 'r' : 'l'}`,
      { width: r * 0.14, height: r * 0.1, depth: r * 0.24 },
      scene,
    );
    shoe.parent = pivot;
    shoe.position.set(0, -r * 0.48, r * 0.05);
    shoe.material = shoeMat;
    registerBodyPart(shoe);

    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  // Pre-allocated animation state (zero per-frame allocations)
  const rollAxis = new Vector3();
  const stepQuat = Quaternion.Identity();
  const shellQuat = Quaternion.Identity();
  let facingYaw = Math.PI * 0.25;
  let walkPhase = 0;
  let idleTime = 0;

  return {
    root,
    shadowMeshes,
    sync(
      player: RemasterPlayerState | undefined,
      dtSeconds: number,
      introduction = false,
      introductionProgress = 0,
      introductionYaw = Math.PI * 0.25,
    ) {
      if (introduction) facingYaw = introductionYaw;
      if (!player) {
        root.setEnabled(false);
        return;
      }
      const respawnScale =
        player.life === 'respawning'
          ? (player.hamsterballRespawnScale ?? 0)
          : 1;
      root.scaling.setAll(respawnScale);
      root.setEnabled(respawnScale > 0 && !player.pipeHidden);
      root.position.set(
        player.position.x + (player.hamsterballSuctionShake?.x ?? 0),
        player.position.y + r + (player.hamsterballSuctionShake?.y ?? 0),
        player.position.z + (player.hamsterballSuctionShake?.z ?? 0),
      );

      const patches = player.hamsterballTarPatches ?? [];
      while (tarPatches.length < Math.min(30, patches.length)) createTarPatch();
      for (let i = 0; i < tarPatches.length; i++) {
        const node = tarPatches[i]!,
          patch = patches[i];
        node.setEnabled(Boolean(patch));
        if (patch) {
          patchNormal.set(patch.normal.x, patch.normal.y, patch.normal.z);
          Quaternion.FromUnitVectorsToRef(
            patchForward,
            patchNormal,
            node.rotationQuaternion!,
          );
        }
      }
      const vx = player.velocity.x;
      const vz = player.velocity.z;
      const speedXZ = Math.hypot(vx, vz);
      idleTime += dtSeconds;

      // 1) Roll the outer transparent sphere physically along (vx, vz)
      if (speedXZ > 0.04 && dtSeconds > 0) {
        // Left-handed BabylonJS: moving along (vx, 0, vz) rolls around axis (vz, 0, -vx)
        rollAxis.set(vz / speedXZ, 0, -vx / speedXZ);
        const rollAngle = (speedXZ * dtSeconds) / r;
        Quaternion.RotationAxisToRef(rollAxis, rollAngle, stepQuat);
        stepQuat.multiplyToRef(shellQuat, shellQuat);
        shellQuat.normalize();
        shellPivot.rotationQuaternion!.copyFrom(shellQuat);
      }

      const nativeRoll = player.hamsterballShellRotation;
      if (nativeRoll) {
        shellQuat.set(nativeRoll.x, nativeRoll.y, nativeRoll.z, nativeRoll.w);
        shellPivot.rotationQuaternion!.copyFrom(shellQuat);
      }

      // 2) Turn the red-haired boy smoothly toward the movement direction (or spin if dizzy)
      if (player.dizzyTimer > 0) {
        facingYaw += dtSeconds * 9.5;
        headPivot.rotation.z = Math.sin(idleTime * 16) * 0.28;
      } else {
        headPivot.rotation.z *= Math.max(0, 1 - dtSeconds * 8);
        if (speedXZ > 0.25) {
          const targetYaw = Math.atan2(vx, vz);
          const blend = Math.min(1, dtSeconds * 11);
          facingYaw += shortestAngleDelta(facingYaw, targetYaw) * blend;
        }
      }
      boyPivot.rotation.y = facingYaw;

      // 3) Animate legs & hands pressing/rolling the inner wall at exact speed cadence
      const speedNorm = Math.min(1, speedXZ / 8.5);
      if (speedXZ > 0.2) {
        walkPhase += dtSeconds * (4.5 + speedXZ * 2.1);
        const stride = 0.28 + speedNorm * 0.62;
        const swing = Math.sin(walkPhase);
        leftLegPivot.rotation.x = -swing * stride;
        rightLegPivot.rotation.x = swing * stride;
        // Hands stay on the front inner wall (~-1.25 rad) and push in alternation!
        const armPush = 0.18 + speedNorm * 0.34;
        leftArmPivot.rotation.x = -1.25 + swing * armPush;
        rightArmPivot.rotation.x = -1.25 - swing * armPush;
        torsoPivot.rotation.x = 0.1 + speedNorm * 0.24;
        boyPivot.position.y = Math.abs(swing) * r * 0.06 * speedNorm;
      } else {
        // Calm standing idle with gentle breathing and hands resting on the glass wall
        const breath = Math.sin(idleTime * 2.6);
        const damp = Math.max(0, 1 - dtSeconds * 8);
        leftLegPivot.rotation.x *= damp;
        rightLegPivot.rotation.x *= damp;
        leftArmPivot.rotation.x = -1.22 + breath * 0.04;
        rightArmPivot.rotation.x = -1.22 - breath * 0.04;
        torsoPivot.rotation.x = 0.05 + breath * 0.02;
        boyPivot.position.y = breath * r * 0.015;
      }
      const cheer = introduction ? chaChaCelebration(introductionProgress) : 0;
      if (cheer > 0) {
        boyPivot.position.y += cheer * r * 0.12;
        leftArmPivot.rotation.x = rightArmPivot.rotation.x =
          -1.22 - cheer * 1.55;
        leftArmPivot.rotation.z = -cheer * 0.35;
        rightArmPivot.rotation.z = cheer * 0.35;
        leftLegPivot.rotation.x = -cheer * 0.22;
        rightLegPivot.rotation.x = cheer * 0.22;
      } else {
        leftArmPivot.rotation.z = 0;
        rightArmPivot.rotation.z = 0;
      }
    },
  };
}
