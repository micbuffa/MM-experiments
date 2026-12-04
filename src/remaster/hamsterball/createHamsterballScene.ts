import { createExpertJudgeScores } from './createExpertJudgeScores';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { NeonLightFalloff } from './hamsterballNeonRendering';
import {
  isNeonOverlay,
  neonMaterialEmission,
} from './hamsterballNeonMaterials';
import {
  writeNeonPlayerLightPosition,
  writeNeonArenaLightPosition,
} from './hamsterballNeonLight';
import { hamsterballSunDirection } from './hamsterballSunDirection';
import { createPracticeCatchUpLabel } from '../../rendering/createPracticeCatchUpLabel';
import { setShadowGeneratorRefresh } from '../../rendering/createPracticeSun';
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
  HAMSTERBALL_TICK_SECONDS,
  mousetrapFlightPose,
  MOUSETRAP_FLIGHT_TICKS,
} from './hamsterballMechanics';
import { createHamsterballCameras } from './createHamsterballCameras';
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
import { createChaChaBall } from './createChaChaBall';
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
  getCameraForwardToRef(out: Vector3, player?: 1 | 2): void;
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
  const isNeonArena = world.markers.some((m) => m.name.startsWith('FLICKRING'));
  const isNeon =
    isNeonArena || world.markers.some((m) => m.name.startsWith('NEONPLATFORM'));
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
  hemi.intensity = isNeon ? 0 : 0.78;
  hemi.diffuse = new Color3(1.0, 0.98, 1.0);
  hemi.groundColor = new Color3(0.38, 0.28, 0.45);

  const direction = hamsterballSunDirection(
    world.lights[0]?.position,
    world.goalBounds,
  );
  const sun = new DirectionalLight(
    'hb-sun',
    new Vector3(direction.x, direction.y, direction.z).normalize(),
    scene,
  );
  sun.position = new Vector3(
    (world.courseBounds.minX + world.courseBounds.maxX) * 0.5 + 30,
    world.courseBounds.maxY + 45,
    (world.courseBounds.minZ + world.courseBounds.maxZ) * 0.5 - 25,
  );
  sun.intensity = isNeon ? 0 : 1.05;
  const neonLights = isNeon
    ? (isNeonArena ? [0] : [1, 2]).map((id) => {
        const light = new PointLight(
          `hb-neon-light-${id}`,
          Vector3.Zero(),
          scene,
        );
        // Native0x42936b..379 / 0x4293be: yellow diffuse10,10,0; range400.
        light.diffuse.set(1, 1, 0);
        light.specular.set(0, 0, 0);
        light.intensity = 10;
        light.range = 10;
        return light;
      })
    : [];
  sun.diffuse = new Color3(1.0, 0.99, 0.96);

  // Keep the shadow projection fixed so scenery shadows stay anchored in the world.
  // Fit the complete caster bounds once, including tall and long courses.
  // A fixed 100-unit box clips the end of Tower and most of Up.
  sun.shadowFrustumSize = 0;
  sun.autoUpdateExtends = false;
  sun.autoCalcShadowZBounds = true;
  // 2048² uses one quarter of the shadow-map texels of 4096². The actors still
  // cast animated shadows, but update them at half the display refresh rate.
  const shadows = new ShadowGenerator(2048, sun);
  setShadowGeneratorRefresh(shadows, isNeon ? 'once' : 'half-rate');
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
    readonly neonOverlay: boolean;
    readonly isWall: boolean;
    readonly isGoal: boolean;
    readonly noShadow: boolean;
    readonly bumper: string;
    readonly diffuse: readonly [number, number, number];
    readonly emissive: readonly [number, number, number];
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
    const neonOverlay = isNeon && isNeonOverlay(batch);
    const isGoal =
      batch.kind === 'goal' || /^goal(?:-round)?\.png$/i.test(texName ?? '');
    const isWall = batch.name.toUpperCase().startsWith('S:WALLS');
    const d = batch.material.diffuse;
    const dr = Math.round(d.r * 20) / 20;
    const dg = Math.round(d.g * 20) / 20;
    const db = Math.round(d.b * 20) / 20;
    const bumper = batch.name.startsWith('N:BUMPER') ? batch.name : '';
    const e = isNeon ? neonMaterialEmission(batch) : { r: 0, g: 0, b: 0 };
    const key = `${neonOverlay ? 'overlay' : ''}|${e.r},${e.g},${e.b}|${isGoal ? 'goal' : ''}|${bumper}|${texName ?? 'solid'}|${isDecal ? 'd' : isWall ? 'w' : 's'}|${batch.noShadow ? 'ns' : 'sh'}|${dr},${dg},${db}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        texName,
        isDecal,
        neonOverlay,
        isWall,
        isGoal,
        noShadow: batch.noShadow,
        bumper,
        diffuse: [d.r, d.g, d.b],
        emissive: [e.r, e.g, e.b],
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
    if (bucket.neonOverlay) {
      mat.zOffset = -2;
      mat.backFaceCulling = false;
    }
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
    if (isNeon) {
      mat.emissiveColor.set(...bucket.emissive);
      // StandardMaterial already modulates emission by the diffuse texture.
      // An emissiveTexture would ADD a second white emission (Babylon9.33.2).
    }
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
    readonly originY: number;
    readonly swirlDegreesPerTick?: number;
    readonly meshes: readonly AbstractMesh[];
  }[] = [];
  for (let pIdx = 0; pIdx < movingProps.length; pIdx++) {
    const prop = movingProps[pIdx]!;
    const root = new TransformNode(`hb-prop-${pIdx}`, scene);
    root.position.set(prop.origin.x, prop.origin.y, prop.origin.z);
    if (prop.motion === 'expertJudge') root.scaling.setAll(1.5);
    if (prop.motion === 'expertSawFace') root.scaling.setAll(0.7);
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
      if (isNeon && isNeonOverlay(batch)) {
        mat.zOffset = -2;
        mat.backFaceCulling = false;
      }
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
      if (isNeon) {
        const e = neonMaterialEmission(batch);
        mat.emissiveColor.set(e.r, e.g, e.b);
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
      originY: prop.origin.y,
      swirlDegreesPerTick: prop.swirlDegreesPerTick ?? 0.5,
      meshes: root.getChildMeshes(),
    });
  }

  const syncExpertJudges = createExpertJudgeScores(scene, movingProps);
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
  if (isNeonArena) {
    for (const rig of [first, second])
      for (const mesh of rig.root.getChildMeshes())
        if (mesh.material instanceof StandardMaterial)
          mesh.material.emissiveColor.set(
            mesh.material.diffuseColor.r,
            mesh.material.diffuseColor.g,
            0,
          );
  }
  const firstTrail = createMarbleTrail(scene, 'hb-trail-1', false);
  const secondTrail = createMarbleTrail(scene, 'hb-trail-2', true);
  for (const m of first.shadowMeshes) shadows.addShadowCaster(m, false);
  for (const m of second.shadowMeshes) shadows.addShadowCaster(m, false);

  // BadBall enemy spheres (e.g. Level 2 Intermediate Race)
  const badBallMat = new StandardMaterial('hb-badball-mat', scene);
  badBallMat.diffuseColor = new Color3(0.1, 0.1, 0.14);
  badBallMat.specularColor = new Color3(0.6, 0.6, 0.6);
  badBallMat.specularPower = 48;
  badBallMat.emissiveColor = isNeonArena ? new Color3(1, 1, 0) : Color3.Black();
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
        if (isNeonArena && mesh.material instanceof StandardMaterial) {
          mesh.material.diffuseColor.set(1, 1, 0);
          mesh.material.emissiveColor.set(1, 1, 0);
        }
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
  const timeLabels = [
    createPracticeCatchUpLabel(scene, 'hb-time-1', false, '+5'),
    createPracticeCatchUpLabel(scene, 'hb-time-2', true, '+5'),
  ];
  const firstAward = createScoreAward(scene, 'hb-award-1', false);
  const secondAward = createScoreAward(scene, 'hb-award-2', true);

  const cameras = createHamsterballCameras(scene, engine, world);
  const cam = cameras.first;
  // Establish complete bounds before a caller renders a subset of casters.
  for (const mesh of shadows.getShadowMap()?.renderList ?? [])
    mesh.computeWorldMatrix(true);
  shadows.getTransformMatrix();
  let animTime = 0;

  const forwardAxis = new Vector3(0, 0, 1);

  if (isNeon)
    for (const material of scene.materials)
      if (material instanceof StandardMaterial) new NeonLightFalloff(material);

  return {
    scene,
    camera: {
      select() {
        // Dedicated ChaChaBall camera model for both race views.
      },
      setFov(fovDeg: number) {
        // Tighter telephoto quasi-isometric lens matching original Hamsterball (~29 deg)
        cameras.setFov(fovDeg);
      },
    },
    getCameraForwardToRef(out: Vector3, player: 1 | 2 = 1) {
      const controlCamera = player === 2 && !world.arena ? cameras.second : cam;
      controlCamera.getDirectionToRef(forwardAxis, out);
    },
    sync(snapshot: RemasterSnapshot, dtSeconds: number) {
      animTime += dtSeconds;
      for (let i = 0; i < neonLights.length; i++) {
        const light = neonLights[i]!;
        if (isNeonArena) {
          light.setEnabled(snapshot.players.length > 0);
          writeNeonArenaLightPosition(
            snapshot.players.map((p) => p.position),
            light.position,
          );
          continue;
        }
        const player = snapshot.players[i];
        light.setEnabled(
          !!player && (snapshot.hamsterballNeon?.lights[i] ?? true),
        );
        if (player)
          writeNeonPlayerLightPosition(player.position, light.position);
      }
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
          (world.arena ? cam : cameras.second).position.x -
            (p2?.position.x ?? 0),
          (world.arena ? cam : cameras.second).position.z -
            (p2?.position.z ?? 0),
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
      for (let i = 0; i < timeLabels.length; i++) {
        const player = snapshot.players[i];
        const visible = player && player.timeBonusTimer > 0;
        timeLabels[i]!(
          visible ? player.position : null,
          visible ? 0 : undefined,
        );
      }
      syncActors(snapshot.hamsterballActors ?? []);
      // Sync animated moving props (e.g. Level 2 drawbridge)
      for (const prop of animatedPropNodes) {
        const expertPose = snapshot.hamsterballExpert?.poses[prop.index];
        if (expertPose) {
          prop.root.position.set(
            expertPose.position.x,
            expertPose.position.y,
            expertPose.position.z,
          );
          prop.root.rotation.set(
            expertPose.pitch,
            expertPose.yaw,
            expertPose.roll,
          );
          for (const mesh of prop.meshes) mesh.isVisible = expertPose.visible;
          continue;
        }
        const angle =
          prop.motion.startsWith('tower') || prop.motion === 'upSpeedCylinder'
            ? (snapshot.hamsterballPropAngles?.[prop.index] ?? 0)
            : prop.motion === 'drawbridge'
              ? computeDrawbridgeAngle(snapshot.bridgePhase)
              : level3PropAngle(
                  prop.motion,
                  snapshot.bridgePhase,
                  prop.index,
                  prop.swirlDegreesPerTick,
                );
        if (
          prop.motion === 'neonPlatform' ||
          prop.motion === 'upLifter' ||
          prop.motion === 'upTimeButton'
        )
          prop.root.position.y =
            prop.originY + (snapshot.hamsterballPropHeights?.[prop.index] ?? 0);
        if (prop.motion === 'neonFloor')
          for (const mesh of prop.meshes)
            mesh.isVisible =
              snapshot.hamsterballNeon?.visible[prop.index] ?? true;
        if (prop.motion === 'secret' || prop.motion === 'secretUnlock')
          for (const mesh of prop.meshes)
            mesh.visibility =
              snapshot.hamsterballSecretOpacity?.[prop.index] ?? 0;
        prop.root.rotation.set(
          prop.motion === 'waterwheel' ||
            prop.motion === 'upSpeedCylinder' ||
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

      syncExpertJudges(snapshot);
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

      cameras.sync(snapshot, dtSeconds);
    },
    dispose() {
      scene.dispose();
    },
  };
}
