import { createTowerChomper } from './createTowerChomper';
import { createTowerBridgeChains } from './createTowerBridgeChains';
import {
  HAMSTERBALL_FLAG_SEGMENTS,
  writeHamsterballFlagPositions,
  hamsterballFlagIndices,
  isVisibleHamsterballBatch,
  hamsterballFlagPole,
} from './hamsterballFlag';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { createNativeMeshes } from './createNativeMesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { createHamsterballActors } from './createHamsterballActors';
import { SECRET_UNLOCK_TILE_LIFT, level3PropAngle } from './hamsterballLevel3';
import {
  createHamsterballCameraPath,
  createChomperCameraHold,
  sampleHamsterballOpeningToRef,
} from './hamsterballCamera';
import {
  HAMSTERBALL_TICK_SECONDS,
  mousetrapFlightPose,
  MOUSETRAP_FLIGHT_TICKS,
} from './hamsterballMechanics';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import type { PracticeCameraPreset } from '../../game/modern/practiceCameraSettings';
import { createDizzyStars } from '../../rendering/createDizzyStars';
import { createPracticeRespawn } from '../../rendering/createPracticeRespawn';
import { createScoreAward } from '../../rendering/createScoreAward';
import { createStarfield } from '../../rendering/createStarfield';
import type { RemasterSnapshot } from '../engine/remasterSimulation';
import { createMarbleTrail } from '../rendering/createMarbleTrail';
import { createChaChaBall, CHACHABALL_VISUAL_RADIUS } from './createChaChaBall';
import type { HamsterballMovingProp } from './createHamsterballPhysics';
import {
  computeDrawbridgeAngle,
  type HamsterballPropMotion,
} from './hamsterballCatalog';
import type { ParsedMeshWorld } from './parseMeshWorld';

export interface HamsterballSceneView {
  readonly scene: Scene;
  readonly camera: {
    select(preset: PracticeCameraPreset): void;
    setFov(fov: number): void;
  };
  getCameraForwardToRef(out: Vector3): void;
  sync(snapshot: RemasterSnapshot, dtSeconds: number): void;
  dispose(): void;
}

/**
 * Builds a complete BabylonJS 3D scene for any parsed Hamsterball `.MESHWORLD`,
 * merging octree batches by material/texture for low draw calls, animating
 * checkered flags, casting live marble shadows, and driving the dedicated ChaChaBall camera.
 */
export function createHamsterballScene(
  engine: AbstractEngine,
  world: ParsedMeshWorld,
  textureBaseUrl: string,
  movingProps: readonly HamsterballMovingProp[] = [],
): HamsterballSceneView {
  const scene = new Scene(engine);
  const background = world.backgroundColor ?? [0.65, 0.85, 0.7];
  scene.clearColor = new Color4(...background, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = new Color3(...background);
  scene.fogStart = 35;
  scene.fogEnd = 180;

  const hemi = new HemisphericLight(
    'hb-hemi',
    new Vector3(0.25, 1, -0.2),
    scene,
  );
  hemi.intensity = 0.78;
  hemi.diffuse = new Color3(1.0, 0.98, 1.0);
  hemi.groundColor = new Color3(0.38, 0.28, 0.45);

  const sun = new DirectionalLight(
    'hb-sun',
    new Vector3(-0.35, -0.5, 0.32).normalize(),
    scene,
  );
  sun.position = new Vector3(
    (world.courseBounds.minX + world.courseBounds.maxX) * 0.5 + 30,
    world.courseBounds.maxY + 45,
    (world.courseBounds.minZ + world.courseBounds.maxZ) * 0.5 - 25,
  );
  sun.intensity = 1.05;
  sun.diffuse = new Color3(1.0, 0.99, 0.96);

  // Follow the player so long courses retain enough texels for the flag silhouettes.
  sun.shadowFrustumSize = 100;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 220;
  sun.autoCalcShadowZBounds = false;
  const shadows = new ShadowGenerator(4096, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.transparencyShadow = true;
  shadows.bias = 0.0005;
  shadows.normalBias = 0.06;
  shadows.customAllowRendering = (subMesh) => {
    const pole = subMesh.getMesh().name.startsWith('hb-flag-pole-shadow-');
    shadows.bias = pole ? 0.00002 : 0.0005;
    shadows.normalBias = pole ? 0.001 : 0.06;
    return true;
  };

  if (!world.backgroundColor) createStarfield(scene);

  // Merge octree batches by (textureName, kind, noShadow, diffuseRGB) to keep draw calls minimal.
  // Keep N:GOAL visible (it carries GreyOutlineChecker.png); only hide E:LIMIT (invisible void plane).
  interface Bucket {
    readonly key: string;
    readonly texName: string | undefined;
    readonly isDecal: boolean;
    readonly isWall: boolean;
    readonly isGoal: boolean;
    readonly noShadow: boolean;
    readonly bumper: string;
    readonly diffuse: readonly [number, number, number];
    readonly indices: number[];
  }
  const buckets = new Map<string, Bucket>();
  for (const batch of world.batches) {
    if (!isVisibleHamsterballBatch(batch)) continue;
    if (
      batch.kind === 'limit' ||
      batch.kind === 'nodizzy' ||
      batch.kind === 'trigger'
    )
      continue;
    const texName = batch.material.textures[0];
    const isDecal = batch.kind === 'decal';
    const isGoal =
      batch.kind === 'goal' || /^goal(?:-round)?\.png$/i.test(texName ?? '');
    const isWall = batch.name.toUpperCase().startsWith('S:WALLS');
    const d = batch.material.diffuse;
    const dr = Math.round(d.r * 20) / 20;
    const dg = Math.round(d.g * 20) / 20;
    const db = Math.round(d.b * 20) / 20;
    const bumper = batch.name.startsWith('N:BUMPER') ? batch.name : '';
    const key = `${isGoal ? 'goal' : ''}|${bumper}|${texName ?? 'solid'}|${isDecal ? 'd' : isWall ? 'w' : 's'}|${batch.noShadow ? 'ns' : 'sh'}|${dr},${dg},${db}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        texName,
        isDecal,
        isWall,
        isGoal,
        noShadow: batch.noShadow,
        bumper,
        diffuse: [d.r, d.g, d.b],
        indices: [],
      };
      buckets.set(key, bucket);
    }
    for (const idx of batch.indices) bucket.indices.push(idx);
  }

  const textureCache = new Map<string, Texture>();
  const getTexture = (name: string, hasAlpha: boolean): Texture => {
    const isTinyChecker = /checker/i.test(name) && !/flag/i.test(name);
    const cacheKey = `${name}|${hasAlpha ? 'a' : 'o'}`;
    let tex = textureCache.get(cacheKey);
    if (!tex) {
      // Hamsterball's PinkChecker.bmp & GreyOutlineChecker.png are 2x2 pixel textures:
      // trilinear mipmapping blurs them into solid pink, so use NEAREST without mipmaps!
      tex = new Texture(
        `${textureBaseUrl}${encodeURIComponent(name)}`,
        scene,
        isTinyChecker,
        true,
        isTinyChecker
          ? Texture.NEAREST_SAMPLINGMODE
          : Texture.TRILINEAR_SAMPLINGMODE,
      );
      tex.wrapU = Texture.WRAP_ADDRESSMODE;
      tex.wrapV = Texture.WRAP_ADDRESSMODE;
      tex.hasAlpha = hasAlpha;
      textureCache.set(cacheKey, tex);
    }
    return tex;
  };

  const goalMaterials: StandardMaterial[] = [];
  const bumperMaterials = new Map<string, StandardMaterial>();
  let meshIdx = 0;
  for (const bucket of buckets.values()) {
    const mesh = new Mesh(`hb-mesh-${meshIdx++}`, scene);
    const vd = new VertexData();
    vd.positions = world.positions;
    vd.normals = world.normals;
    vd.uvs = world.uvs;
    vd.indices = bucket.indices;
    vd.applyToMesh(mesh);
    mesh.isPickable = false;

    const mat = new StandardMaterial(`hb-mat-${meshIdx}`, scene);
    if (bucket.texName) {
      const tex = getTexture(bucket.texName, bucket.isDecal);
      mat.diffuseTexture = tex;
      if (bucket.isDecal) {
        mat.useAlphaFromDiffuseTexture = true;
        mat.zOffset = -2;
        mat.backFaceCulling = false;
      }
      mat.diffuseColor = new Color3(1, 1, 1);
    } else if (bucket.isWall && !world.arena) {
      // Slightly deeper rose-violet shading on cliff walls so walkable checkered floors pop clearly.
      mat.diffuseColor = new Color3(
        bucket.diffuse[0] * 0.72,
        bucket.diffuse[1] * 0.62,
        bucket.diffuse[2] * 0.78,
      );
    } else {
      mat.diffuseColor = new Color3(
        bucket.diffuse[0],
        bucket.diffuse[1],
        bucket.diffuse[2],
      );
    }
    mat.specularColor = world.arena
      ? Color3.Black()
      : bucket.isWall
        ? new Color3(0.08, 0.08, 0.12)
        : new Color3(0.28, 0.25, 0.34);
    mesh.material = mat;
    if (bucket.isGoal) goalMaterials.push(mat);
    if (bucket.bumper) {
      mat.specularColor.set(0, 0, 0);
      bumperMaterials.set(bucket.bumper, mat);
    }
    // Course silhouettes, including the bridge, must project onto adjacent walls.
    mesh.receiveShadows = !bucket.isDecal;
    if (!world.arena && !bucket.isDecal) shadows.addShadowCaster(mesh);
  }

  // Animated moving sub-mesh props (e.g. Level 2 drawbridge hinged at prop.origin)
  const unlockTileMaterials: StandardMaterial[] = [];
  const lockedTileTexture = getTexture('LockTile.png', false);
  const unlockedTileTexture = getTexture('LockTile2.png', false);
  const animatedPropNodes: {
    readonly root: TransformNode;
    readonly motion: HamsterballPropMotion;
    readonly yaw: number;
    readonly index: number;
    readonly swirlDegreesPerTick?: number;
    readonly meshes: readonly AbstractMesh[];
  }[] = [];
  for (let pIdx = 0; pIdx < movingProps.length; pIdx++) {
    const prop = movingProps[pIdx]!;
    const root = new TransformNode(`hb-prop-${pIdx}`, scene);
    root.position.set(prop.origin.x, prop.origin.y, prop.origin.z);
    for (let bIdx = 0; bIdx < prop.world.batches.length; bIdx++) {
      const batch = prop.world.batches[bIdx]!;
      if (
        batch.kind === 'limit' ||
        batch.kind === 'nodizzy' ||
        batch.kind === 'trigger'
      )
        continue;
      const texName = batch.material.textures[0];
      const isDecal = batch.kind === 'decal';

      const mesh = new Mesh(`hb-prop-${pIdx}-m-${bIdx}`, scene);
      const vd = new VertexData();
      vd.positions = prop.world.positions;
      vd.normals = prop.world.normals;
      vd.uvs = prop.world.uvs;
      vd.indices = [...batch.indices];
      vd.applyToMesh(mesh);
      mesh.parent = root;
      mesh.isPickable = false;
      const mat = new StandardMaterial(`hb-prop-${pIdx}-mat-${bIdx}`, scene);
      if (texName) {
        mat.diffuseTexture = getTexture(texName, isDecal);
        if (isDecal) {
          mat.useAlphaFromDiffuseTexture = true;
          mat.zOffset = -2;
          mat.backFaceCulling = false;
        }
        mat.diffuseColor = new Color3(1, 1, 1);
      } else {
        const d = batch.material.diffuse;
        mat.diffuseColor = new Color3(
          Math.max(0.15, d.r),
          Math.max(0.15, d.g),
          Math.max(0.15, d.b),
        );
      }
      if (batch.name.startsWith('N:UNLOCKSECRET')) {
        mesh.position.y = SECRET_UNLOCK_TILE_LIFT;
        mat.backFaceCulling = false;
        unlockTileMaterials.push(mat);
        mat.diffuseTexture = lockedTileTexture;
        mat.zOffset = -2;
      }
      if (prop.motion === 'secret' || prop.motion === 'secretUnlock') {
        mat.specularColor = Color3.Black();
      } else mat.specularColor = new Color3(0.28, 0.25, 0.34);
      mesh.material = mat;
      mesh.receiveShadows = !isDecal;
      if (!world.arena && !isDecal && !batch.noShadow)
        shadows.addShadowCaster(mesh);
    }
    animatedPropNodes.push({
      root,
      motion: prop.motion,
      yaw: prop.yaw ?? 0,
      index: pIdx,
      swirlDegreesPerTick: prop.swirlDegreesPerTick ?? 0.5,
      meshes: root.getChildMeshes(),
    });
  }

  const syncTowerChomper = createTowerChomper(
    scene,
    world,
    getTexture,
    (mesh) => shadows.addShadowCaster(mesh),
  );
  const syncTowerChains = createTowerBridgeChains(
    scene,
    movingProps,
    world.bridgeChainMesh,
    getTexture,
  );
  const arenaLiftRoots: TransformNode[] = [];
  if (world.arenaSpawnMesh)
    for (let i = 0; i < 2; i++) {
      const root = new TransformNode(`hb-arena-lift-${i}`, scene);
      for (const mesh of createNativeMeshes(
        scene,
        `hb-arena-lift-${i}`,
        {
          ...world.arenaSpawnMesh,
          batches: world.arenaSpawnMesh.batches.filter((b) => !b.noCollide),
        },
        getTexture,
      ))
        mesh.parent = root;
      root.setEnabled(false);
      arenaLiftRoots.push(root);
    }
  const syncActors = createHamsterballActors(scene, world, getTexture);

  // Markers locate the TOP of native masts: their geometry already exists in
  // the course. Adding another visible cylinder doubled their height.
  const flagCloths: Mesh[] = [];
  const flagPositions = new Float32Array((HAMSTERBALL_FLAG_SEGMENTS + 1) * 6);
  const flagNormals = new Float32Array(flagPositions.length);
  const flagIndices = hamsterballFlagIndices();
  writeHamsterballFlagPositions(flagPositions, 0);
  VertexData.ComputeNormals(flagPositions, flagIndices, flagNormals);
  const poleMat = new StandardMaterial('hb-flag-shadow-mat', scene);
  for (let i = 0; i < world.flags.length; i++) {
    const f = world.flags[i]!;
    const root = new TransformNode(`hb-flag-${i}`, scene);
    root.position.set(f.position.x, f.position.y, f.position.z);
    root.rotation.set(
      (-f.rotation.x * Math.PI) / 180,
      (-f.rotation.y * Math.PI) / 180,
      (-f.rotation.z * Math.PI) / 180,
    );
    const cloth = new Mesh(`hb-flag-cloth-${i}`, scene);
    const data = new VertexData();
    data.positions = flagPositions;
    data.normals = flagNormals;
    data.indices = flagIndices;
    data.uvs = Array.from({ length: HAMSTERBALL_FLAG_SEGMENTS + 1 }, (_, n) => [
      n / HAMSTERBALL_FLAG_SEGMENTS,
      1,
      n / HAMSTERBALL_FLAG_SEGMENTS,
      0,
    ]).flat();
    data.applyToMesh(cloth, true);
    cloth.parent = root;
    cloth.setBoundingInfo(
      new BoundingInfo(new Vector3(-0.5, -1.875, 0), new Vector3(0.5, 0, 2.5)),
    );
    const material = new StandardMaterial(`hb-flag-cloth-mat-${i}`, scene);
    material.diffuseTexture = getTexture(
      f.materials[0]?.textures[0] ?? 'BlackCheckerFlag.png',
      true,
    );
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;
    material.emissiveColor.set(0.22, 0.22, 0.25);
    cloth.material = material;
    cloth.isPickable = false;
    shadows.addShadowCaster(cloth);
    flagCloths.push(cloth);
    const pole = hamsterballFlagPole(world, f.position);
    if (pole.indices.length) {
      const mesh = new Mesh(`hb-flag-pole-shadow-${i}`, scene),
        data = new VertexData();
      data.positions = pole.positions;
      data.normals = pole.normals;
      data.indices = pole.indices;
      data.applyToMesh(mesh);
      mesh.material = poleMat;
      mesh.layerMask = 0;
      mesh.isPickable = false;
      shadows.addShadowCaster(mesh);
    }
  }

  const tarMarks: TransformNode[] = [];
  const createTarMark = () => {
    const root = new TransformNode(`hb-tar-mark-${tarMarks.length}`, scene);
    if (world.tarBubbleMesh) {
      for (const mesh of createNativeMeshes(
        scene,
        `${root.name}-blob`,
        world.tarBubbleMesh,
        getTexture,
      ))
        mesh.parent = root;
    } else {
      const mesh = CreateSphere(
        `${root.name}-blob`,
        { diameter: 2.7, segments: 8 },
        scene,
      );
      mesh.parent = root;
      mesh.position.y = 1.8;
      mesh.isPickable = false;
      const material = new StandardMaterial(`${root.name}-mat`, scene);
      material.diffuseColor.set(0.025, 0.025, 0.025);
      mesh.material = material;
    }
    tarMarks.push(root);
    return root;
  };

  const coating = world.tarCoatingMesh
    ? { geometry: world.tarCoatingMesh, getTexture }
    : undefined;
  const first = createChaChaBall(
    scene,
    'chachaball-1',
    false,
    coating,
    world.arena,
  );
  const second = createChaChaBall(
    scene,
    'chachaball-2',
    true,
    coating,
    world.arena,
  );
  const firstTrail = createMarbleTrail(scene, 'hb-trail-1', false);
  const secondTrail = createMarbleTrail(scene, 'hb-trail-2', true);
  for (const m of first.shadowMeshes) shadows.addShadowCaster(m, false);
  for (const m of second.shadowMeshes) shadows.addShadowCaster(m, false);

  // BadBall enemy spheres (e.g. Level 2 Intermediate Race)
  const badBallMat = new StandardMaterial('hb-badball-mat', scene);
  badBallMat.diffuseColor = new Color3(0.1, 0.1, 0.14);
  badBallMat.specularColor = new Color3(0.6, 0.6, 0.6);
  badBallMat.specularPower = 48;
  badBallMat.emissiveColor = Color3.Black();
  const badBallMeshes: TransformNode[] = world.badBalls.map((bb, idx) => {
    const root = new TransformNode(`hb-badball-${idx}`, scene);
    if (world.badBallMesh) {
      root.scaling.setAll(35 / 25);
      for (const mesh of createNativeMeshes(
        scene,
        `hb-native-8ball-${idx}`,
        world.badBallMesh,
        getTexture,
      )) {
        mesh.parent = root;
        shadows.addShadowCaster(mesh);
      }
    } else {
      const sphere = CreateSphere(
        `hb-badball-fallback-${idx}`,
        { diameter: 1.75, segments: 18 },
        scene,
      );
      sphere.material = badBallMat;
      sphere.parent = root;
      shadows.addShadowCaster(sphere);
    }
    root.position.set(bb.home.x, bb.home.y + 0.875, bb.home.z);
    return root;
  });

  // Original tap contacts launch the complete trap, not an independently hinged wire.
  const mousetrapRoots: TransformNode[] = [];
  const trapWorld = world.mousetrapMesh;
  const trapMaterials = new Map<string, StandardMaterial>();
  for (const [index, marker] of world.mousetraps.entries()) {
    const root = new TransformNode(`hb-mousetrap-${index}`, scene);
    root.position.set(marker.x, marker.y, marker.z);
    root.rotation.y =
      (-(world.mousetrapRotations?.[index]?.y ?? 0) * Math.PI) / 180;
    mousetrapRoots.push(root);
    if (!trapWorld) continue;
    const groups = new Map<string, number[]>();
    for (const batch of trapWorld.batches) {
      const textureName = batch.material.textures[0] ?? '';
      const indices = groups.get(textureName) ?? [];
      indices.push(...batch.indices);
      groups.set(textureName, indices);
      if (!trapMaterials.has(textureName)) {
        const material = new StandardMaterial(`hb-trap-${textureName}`, scene);
        if (textureName)
          material.diffuseTexture = getTexture(textureName, false);
        material.specularColor = new Color3(0.18, 0.18, 0.18);
        trapMaterials.set(textureName, material);
      }
    }
    for (const [textureName, indices] of groups) {
      const mesh = new Mesh(`hb-trap-${index}-${textureName}`, scene);
      const data = new VertexData();
      data.positions = trapWorld.positions;
      data.normals = trapWorld.normals;
      data.uvs = trapWorld.uvs;
      data.indices = indices;
      data.applyToMesh(mesh);
      mesh.parent = root;
      mesh.material = trapMaterials.get(textureName)!;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      shadows.addShadowCaster(mesh);
    }
  }

  const firstRespawn = createPracticeRespawn(scene, 'hb-respawn-1', false);
  const secondRespawn = createPracticeRespawn(scene, 'hb-respawn-2', true);
  const glass = new StandardMaterial('hb-shatter-glass', scene);
  glass.diffuseColor.set(0.72, 0.9, 1);
  glass.specularColor.set(1, 1, 1);
  glass.alpha = 0.65;
  const firstShatter = createPracticeRespawn(
    scene,
    'hb-shatter-1',
    false,
    glass,
  );
  const secondShatter = createPracticeRespawn(
    scene,
    'hb-shatter-2',
    false,
    glass,
  );
  const firstDizzy = createDizzyStars(scene, 'hb-dizzy-1');
  const secondDizzy = createDizzyStars(scene, 'hb-dizzy-2');
  const firstAward = createScoreAward(scene, 'hb-award-1', false);
  const secondAward = createScoreAward(scene, 'hb-award-2', true);

  const cam = new FreeCamera(
    'hb-camera',
    new Vector3(
      world.spawn1P.x + 11.5,
      world.spawn1P.y + 13.0,
      world.spawn1P.z - 9.0,
    ),
    scene,
  );
  cam.fov = (38 * Math.PI) / 180;
  cam.minZ = 0.2;
  cam.maxZ = 450;
  scene.activeCamera = cam;

  const chomperCameraHold = createChomperCameraHold(world);
  const cameraFocus = new Vector3();
  let cameraPath = createHamsterballCameraPath(world);
  let wasOpening = false;
  const camTarget = new Vector3(
    world.spawn1P.x,
    world.spawn1P.y,
    world.spawn1P.z,
  );
  const desiredPos = new Vector3();
  const desiredTarget = new Vector3();
  const lookAhead = new Vector3();
  let animTime = 0;

  const openingPose = { position: desiredPos, target: desiredTarget };

  const forwardAxis = new Vector3(0, 0, 1);

  return {
    scene,
    camera: {
      select() {
        // Shared view contract; ChaChaBall has a single dedicated camera.
      },
      setFov(fovDeg: number) {
        // Tighter telephoto quasi-isometric lens matching original Hamsterball (~29 deg)
        cam.fov = (fovDeg * 0.78 * Math.PI) / 180;
      },
    },
    getCameraForwardToRef(out: Vector3) {
      cam.getDirectionToRef(forwardAxis, out);
    },
    sync(snapshot: RemasterSnapshot, dtSeconds: number) {
      animTime += dtSeconds;
      for (const material of goalMaterials) {
        if (snapshot.goalOwner !== undefined) {
          material.diffuseColor.set(0.35, 1, 0.4);
          material.emissiveColor.set(0.08, 0.3, 0.04);
        } else {
          material.diffuseColor.set(1, 1, 1);
          material.emissiveColor.set(0, 0, 0);
        }
      }
      writeHamsterballFlagPositions(flagPositions, animTime);
      VertexData.ComputeNormals(flagPositions, flagIndices, flagNormals);
      for (const cloth of flagCloths) {
        cloth.updateVerticesData(
          VertexBuffer.PositionKind,
          flagPositions,
          false,
          false,
        );
        cloth.updateVerticesData(
          VertexBuffer.NormalKind,
          flagNormals,
          false,
          false,
        );
      }

      for (const [name, material] of bumperMaterials) {
        const flash = snapshot.hamsterballBumperFlashes?.[name] ?? 0;
        material.diffuseColor.set(flash, flash, flash);
      }
      const lifts = snapshot.hamsterballArenaLifts ?? [];
      for (let i = 0; i < arenaLiftRoots.length; i++) {
        const lift = lifts[i],
          root = arenaLiftRoots[i]!;
        root.setEnabled(Boolean(lift));
        if (lift) root.position.set(lift.x, lift.y, lift.z);
      }
      const riding = (id: 1 | 2) => lifts.some((lift) => lift.player === id);
      const p1 = snapshot.players[0];
      const p2 = snapshot.players[1];
      const p1Visible = Boolean(
        p1 &&
        (p1.life === 'active' ||
          p1.life === 'goal' ||
          p1.life === 'falling' ||
          p1.life === 'melting' ||
          p1.life === 'respawning'),
      );
      const p2Visible = Boolean(
        p2 &&
        (p2.life === 'active' ||
          p2.life === 'goal' ||
          p2.life === 'falling' ||
          p2.life === 'melting' ||
          p2.life === 'respawning'),
      );
      const p1Pos = p1Visible && p1 ? p1.position : null;
      const p2Pos = p2Visible && p2 ? p2.position : null;

      first.sync(
        p1Visible && p1
          ? p1.life === 'respawning' && riding(1)
            ? { ...p1, life: 'active' }
            : p1
          : undefined,
        dtSeconds,
        snapshot.phase === 'opening',
        snapshot.openingProgress,
        Math.atan2(
          cam.position.x - (p1?.position.x ?? 0),
          cam.position.z - (p1?.position.z ?? 0),
        ),
      );
      second.sync(
        p2Visible && p2
          ? p2.life === 'respawning' && riding(2)
            ? { ...p2, life: 'active' }
            : p2
          : undefined,
        dtSeconds,
        snapshot.phase === 'opening',
        snapshot.openingProgress,
        Math.atan2(
          cam.position.x - (p2?.position.x ?? 0),
          cam.position.z - (p2?.position.z ?? 0),
        ),
      );
      firstTrail.update(p1Pos, p1Pos && p1 ? p1.velocity : null, dtSeconds);
      secondTrail.update(p2Pos, p2Pos && p2 ? p2.velocity : null, dtSeconds);
      firstRespawn(
        p1?.life === 'respawning' && !world.arena ? p1.position : null,
        (1 - (p1?.hamsterballRespawnScale ?? 1)) * 45,
      );
      secondRespawn(
        p2?.life === 'respawning' && !world.arena ? p2.position : null,
        (1 - (p2?.hamsterballRespawnScale ?? 1)) * 45,
      );
      firstShatter(
        p1?.life === 'shattered' ? p1.position : null,
        p1 ? (1 - p1.stateTimer / 0.85) * 45 : undefined,
      );
      secondShatter(
        p2?.life === 'shattered' ? p2.position : null,
        p2 ? (1 - p2.stateTimer / 0.85) * 45 : undefined,
      );
      firstDizzy(p1 && p1.dizzyTimer > 0 ? p1.position : null, animTime * 60);
      secondDizzy(p2 && p2.dizzyTimer > 0 ? p2.position : null, animTime * 60);

      const swing = (t: number) => Math.sin(t * 18) * 6;
      firstAward(
        p1?.scoreAward
          ? {
              marble: 'visible',
              x: 0,
              z: 0,
              height: 0,
              scoreAward: {
                points: p1.scoreAward.points,
                offset: swing(p1.scoreAward.timer),
              },
            }
          : undefined,
        p1?.scoreAward ? p1.position : null,
      );
      secondAward(
        p2?.scoreAward
          ? {
              marble: 'visible',
              x: 0,
              z: 0,
              height: 0,
              scoreAward: {
                points: p2.scoreAward.points,
                offset: swing(p2.scoreAward.timer),
              },
            }
          : undefined,
        p2?.scoreAward ? p2.position : null,
      );

      for (const material of unlockTileMaterials)
        material.diffuseTexture = snapshot.hamsterballSecretUnlocked
          ? unlockedTileTexture
          : lockedTileTexture;
      syncActors(snapshot.hamsterballActors ?? []);
      // Sync animated moving props (e.g. Level 2 drawbridge)
      for (const prop of animatedPropNodes) {
        const angle = prop.motion.startsWith('tower')
          ? (snapshot.hamsterballPropAngles?.[prop.index] ?? 0)
          : prop.motion === 'drawbridge'
            ? computeDrawbridgeAngle(snapshot.bridgePhase)
            : level3PropAngle(
                prop.motion,
                snapshot.bridgePhase,
                prop.index,
                prop.swirlDegreesPerTick,
              );
        if (prop.motion === 'secret' || prop.motion === 'secretUnlock')
          for (const mesh of prop.meshes)
            mesh.visibility =
              snapshot.hamsterballSecretOpacity?.[prop.index] ?? 0;
        prop.root.rotation.set(
          prop.motion === 'waterwheel' ||
            (prop.motion.startsWith('tower') &&
              prop.motion !== 'towerDrawbridge' &&
              prop.motion !== 'towerMace')
            ? angle
            : 0,
          prop.yaw +
            (prop.motion === 'swirl' || prop.motion === 'arenaSwirl'
              ? angle
              : 0),
          prop.motion === 'drawbridge' ||
            prop.motion === 'towerDrawbridge' ||
            prop.motion === 'towerMace' ||
            prop.motion === 'tipper'
            ? angle
            : 0,
        );
      }

      syncTowerChomper(snapshot.hamsterballChomper);
      syncTowerChains(snapshot.hamsterballPropAngles ?? []);
      for (const [index, root] of mousetrapRoots.entries()) {
        const remaining = snapshot.mousetrapTimers?.[index] ?? 0;
        const pose = mousetrapFlightPose(
          remaining > 0
            ? MOUSETRAP_FLIGHT_TICKS - remaining / HAMSTERBALL_TICK_SECONDS
            : 0,
        );
        root.position.y = world.mousetraps[index]!.y + pose.height;
        root.rotation.x = pose.pitch;
      }

      // Sync BadBall enemy positions
      for (let i = 0; i < badBallMeshes.length; i++) {
        const enemy = snapshot.enemies[i];
        const mesh = badBallMeshes[i]!;
        if (enemy) {
          mesh.setEnabled(true);
          mesh.position.set(
            enemy.position.x,
            enemy.position.y + 0.875,
            enemy.position.z,
          );
          mesh.rotation.y += dtSeconds * 3.5;
        } else {
          mesh.setEnabled(false);
        }
      }

      let markIndex = 0;
      for (const player of snapshot.players)
        for (const mark of player.hamsterballTarMarks ?? []) {
          if (markIndex >= 256) break;
          const mesh = tarMarks[markIndex++] ?? createTarMark();
          mesh.setEnabled(true);
          // Native0x45c63e: scale=size*.35, origin=floor-30, sink in source units.
          mesh.position.set(
            mark.position.x,
            mark.position.y - 0.75 - mark.sink * 0.025,
            mark.position.z,
          );
          mesh.scaling.setAll(mark.size * 0.35);
        }
      for (; markIndex < tarMarks.length; markIndex++)
        tarMarks[markIndex]!.setEnabled(false);

      const leader = p1 ?? p2;
      if (!leader) return;
      // Approximate the authored positional light over the player shadow volume.
      const authoredLight = world.lights[0];
      if (authoredLight) {
        sun.direction
          .set(
            leader.position.x - authoredLight.position.x,
            leader.position.y - authoredLight.position.y,
            leader.position.z - authoredLight.position.z,
          )
          .normalize();
      }
      sun.position.set(
        leader.position.x - sun.direction.x * 80,
        leader.position.y - sun.direction.y * 80,
        leader.position.z - sun.direction.z * 80,
      );
      if (world.arena) {
        const focus =
          world.markers.find((m) => m.name === 'CAMERALOOKAT')?.position ??
          world.spawn1P;
        cam.position.set(focus.x, focus.y + 22, focus.z - 20);
        camTarget.set(focus.x, focus.y, focus.z);
        cam.setTarget(camTarget);
        return;
      }
      if (snapshot.phase === 'opening') {
        chomperCameraHold.reset();
        const openingAnchor = p2
          ? {
              x: (leader.position.x + p2.position.x) / 2,
              y: (leader.position.y + p2.position.y) / 2,
              z: (leader.position.z + p2.position.z) / 2,
            }
          : leader.position;
        const start = cameraPath.points[cameraPath.points.length - 1]!;
        if (
          Math.hypot(
            start.x - openingAnchor.x,
            start.y - openingAnchor.y,
            start.z - openingAnchor.z,
          ) > 1e-6
        ) {
          cameraPath = createHamsterballCameraPath({
            ...world,
            spawn1P: { ...openingAnchor, y: openingAnchor.y - 0.35 },
          });
        }
        sampleHamsterballOpeningToRef(
          cameraPath,
          snapshot.openingProgress,
          CHACHABALL_VISUAL_RADIUS,
          engine.getAspectRatio(cam) /
            (p2
              ? 1 +
                Math.hypot(
                  leader.position.x - p2.position.x,
                  leader.position.z - p2.position.z,
                ) /
                  3
              : 1),
          openingPose,
        );
        cam.position.copyFrom(desiredPos);
        camTarget.copyFrom(desiredTarget);
        cam.setTarget(camTarget);
        wasOpening = true;
        return;
      }

      const mouthHeld = chomperCameraHold.sampleToRef(leader, cameraFocus);
      const lx = cameraFocus.x;
      const ly = cameraFocus.y + CHACHABALL_VISUAL_RADIUS;
      const lz = cameraFocus.z;

      // Smooth velocity look-ahead like original Hamsterball so upcoming turns/drops stay visible
      const laBlend = Math.min(1, dtSeconds * 4.0);
      lookAhead.x +=
        (Math.max(
          -3.2,
          Math.min(3.2, mouthHeld ? 0 : leader.velocity.x * 0.28),
        ) -
          lookAhead.x) *
        laBlend;
      lookAhead.z +=
        (Math.max(
          -3.2,
          Math.min(3.2, mouthHeld ? 0 : leader.velocity.z * 0.28),
        ) -
          lookAhead.z) *
        laBlend;

      desiredPos.set(
        lx + 19.5 + lookAhead.x * 0.5,
        ly + 13.2,
        lz - 15.5 + lookAhead.z * 0.5,
      );
      desiredTarget.set(lx + 1.8 + lookAhead.x, ly - 1, lz - 1.4 + lookAhead.z);
      if (wasOpening) {
        cam.position.copyFrom(desiredPos);
        camTarget.copyFrom(desiredTarget);
        wasOpening = false;
      }
      const lerp = Math.min(1, dtSeconds * 6.0);
      cam.position.x += (desiredPos.x - cam.position.x) * lerp;
      cam.position.y += (desiredPos.y - cam.position.y) * lerp;
      cam.position.z += (desiredPos.z - cam.position.z) * lerp;
      camTarget.x += (desiredTarget.x - camTarget.x) * lerp;
      camTarget.y += (desiredTarget.y - camTarget.y) * lerp;
      camTarget.z += (desiredTarget.z - camTarget.z) * lerp;
      cam.setTarget(camTarget);
    },
    dispose() {
      scene.dispose();
    },
  };
}
