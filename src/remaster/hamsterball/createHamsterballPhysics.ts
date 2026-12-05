import type { ExpertPose } from './hamsterballExpertMechanics';
import {
  upInertiaAcceleration,
  stepUpInertia,
  upMomentumSpeedLimit,
} from './hamsterballUpInertia';
import {
  gravityLocalToWorld,
  gravitySteeringForce,
  gravityUpDot,
  hamsterballGravityDirection,
  isGravitySupport,
  type HamsterballGravityMode,
} from './hamsterballGravity';
import { UP_VACUUM_EXIT_RADIUS } from './hamsterballUpVacuum';
import {
  pipeCollisionOpenings,
  pipeShellContainsPortals,
  collisionBatchBounds,
  subtractWallOpening,
} from './hamsterballWallOpenings';
import {
  type HamsterballNativeProp,
  level3PropAngle,
} from './hamsterballLevel3';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent';
import '@babylonjs/core/Physics/v2/physicsEngineComponent';
import HavokPhysics from '@babylonjs/havok';
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import {
  PhysicsMotionType,
  PhysicsShapeType,
} from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsMaterialCombineMode } from '@babylonjs/core/Physics/v2/physicsMaterial';
import {
  PhysicsShapeSphere,
  type PhysicsShape,
} from '@babylonjs/core/Physics/v2/physicsShape';
import { PhysicsShapeMesh } from '@babylonjs/core/Physics/v2/physicsShape';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import type { Scene } from '@babylonjs/core/scene';
import { REMASTER_PHYSICS } from '../engine/physicsConstants';
import type {
  PhysicsMarbleSnapshot,
  RemasterPhysicsBackend,
} from '../engine/remasterSimulation';
import type { Vec3 } from '../levels/remasterLevel';
import {
  computeDrawbridgeAngle,
  type HamsterballPropMotion,
} from './hamsterballCatalog';
import {
  HAMSTERBALL_TICK_SECONDS,
  hamsterballFastMotionSubsteps,
  type HamsterballEnemyPhysics,
} from './hamsterballMechanics';
import type { ParsedMeshWorld } from './parseMeshWorld';

export type HamsterballMovingProp = HamsterballNativeProp;

export interface HavokHamsterballBackend
  extends RemasterPhysicsBackend, HamsterballEnemyPhysics {
  dispose(): void;
}

/**
 * Builds Havok static collision meshes (separated into low-bounce floors and
 * bouncy walls by triangle normal), animated moving props (e.g. drawbridges),
 * and 1–2 dynamic marble bodies for a parsed Hamsterball `.MESHWORLD` course.
 */
export async function createHamsterballPhysics(
  scene: Scene,
  world: ParsedMeshWorld,
  twoPlayers: boolean,
  movingProps: readonly HamsterballMovingProp[] = [],
): Promise<HavokHamsterballBackend> {
  const havokInstance = await HavokPhysics({
    locateFile: () => havokWasmUrl,
  });
  const plugin = new HavokPlugin(true, havokInstance);
  const isUpRace = world.markers.some((m) =>
    m.name.startsWith('SPEEDCYLINDER'),
  );
  const isExpertRace = world.markers.some((m) => m.name === 'HAMMERSAFESMACK');
  const isOddRace = world.markers.some((m) => m.name === 'SHRINKCENTER');
  const usesNativeInertia = isUpRace || isExpertRace || isOddRace;
  // Havok stabilization also depends on the world's reference gravity. Using
  // the airborne maximum here erases weak rolling impulses even when a body's
  // gravity factor restores the correct contact acceleration. Keep the native
  // contact minimum as reference and scale each Up body instead.
  scene.enablePhysics(
    new Vector3(
      0,
      usesNativeInertia
        ? -upInertiaAcceleration(0.25)
        : REMASTER_PHYSICS.gravityY,
      0,
    ),
    plugin,
  );

  const ownedMeshes: Mesh[] = [];
  const ownedBodies: PhysicsBody[] = [];
  const ownedShapes: PhysicsShapeMesh[] = [];
  const ownedAggregates: PhysicsAggregate[] = [];

  const pipeIndices: number[] = [];
  const floorIndices: number[] = [];
  const loopIndices: number[] = [];
  const loopCylinders = world.markers.filter(
    (m) =>
      m.name.startsWith('SPEEDCYLINDER') &&
      Math.trunc(360 - Math.fround(m.rotation.y)) % 360 === 0,
  );
  const wallIndices: number[] = [];
  const pos = world.positions;
  const collisionPositions = [...pos];
  const openings = pipeCollisionOpenings(
    world.popoutBounds,
    REMASTER_PHYSICS.marbleRadius,
    // Tower's pipe opens beside the windmill facade. Intermediate's wide bent
    // passage needs its existing chamber, so confine side cuts only in Tower.
    world.markers.some((m) => m.name.toUpperCase() === 'WINDMILL'),
  );

  const inlets = world.batches
    .filter((b) => /^[EN]:DROPIN/i.test(b.name))
    .map((b) => collisionBatchBounds(pos, b.indices));
  for (const batch of world.batches) {
    if (batch.noCollide) continue;
    // Native pipe shells are untextured anonymous meshes enclosing both ports.
    // Keep their walls solid, but let gravity carry the sphere through bends.
    const isPipeShell =
      !batch.name &&
      batch.material.textures.length === 0 &&
      pipeShellContainsPortals(
        collisionBatchBounds(pos, batch.indices),
        inlets,
        world.popoutBounds,
        REMASTER_PHYSICS.marbleRadius,
      );
    const isBackdropWall = batch.name.toUpperCase().startsWith('S:WALLS');
    const idx = batch.indices;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const i0 = idx[t]!;
      const i1 = idx[t + 1]!;
      const i2 = idx[t + 2]!;
      const ax = pos[i0 * 3]!,
        ay = pos[i0 * 3 + 1]!,
        az = pos[i0 * 3 + 2]!;
      const bx = pos[i1 * 3]!,
        by = pos[i1 * 3 + 1]!,
        bz = pos[i1 * 3 + 2]!;
      const cx = pos[i2 * 3]!,
        cy = pos[i2 * 3 + 1]!,
        cz = pos[i2 * 3 + 2]!;
      const ux = bx - ax,
        uy = by - ay,
        uz = bz - az;
      const vx = cx - ax,
        vy = cy - ay,
        vz = cz - az;
      // Left-handed CW front face: outward normal is (v x u) = -(u x v)
      const nx = vy * uz - vz * uy;
      const ny = vz * ux - vx * uz;
      const nz = vx * uy - vy * ux;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-6) continue;
      const loopSurface =
        !batch.name &&
        batch.material.textures.length > 0 &&
        loopCylinders.some((m) => {
          const x = (ax + bx + cx) / 3 - m.position.x,
            y = (ay + by + cy) / 3 - m.position.y,
            z = (az + bz + cz) / 3 - m.position.z;
          return x > -3 && x < 6 && y > -1 && y < 25 && z > -11 && z < 16;
        });
      const indices = isPipeShell
        ? pipeIndices
        : loopSurface
          ? loopIndices
          : (isOddRace && !isBackdropWall) || ny / len >= 0.22
            ? floorIndices
            : wallIndices;
      if (isBackdropWall && openings.length) {
        const triangle = [
          { x: ax, y: ay, z: az },
          { x: bx, y: by, z: bz },
          { x: cx, y: cy, z: cz },
        ];
        let fragments: readonly (readonly Vec3[])[] = [triangle];
        for (const opening of openings)
          fragments = fragments.flatMap((t) => subtractWallOpening(t, opening));
        if (fragments.length === 1 && fragments[0] === triangle)
          indices.push(i0, i1, i2);
        else
          for (const fragment of fragments) {
            const first = collisionPositions.length / 3;
            for (const point of fragment)
              collisionPositions.push(point.x, point.y, point.z);
            indices.push(first, first + 1, first + 2);
          }
      } else indices.push(i0, i1, i2);
    }
  }

  function addStaticCollider(
    name: string,
    indices: number[],
    friction: number,
    restitution: number,
    combine: PhysicsMaterialCombineMode,
  ) {
    if (indices.length === 0) return;
    const mesh = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = collisionPositions;
    vd.indices = indices;
    vd.applyToMesh(mesh);
    mesh.isVisible = false;
    mesh.isPickable = false;
    mesh.computeWorldMatrix(true);
    const shape = new PhysicsShapeMesh(mesh, scene);
    shape.material = {
      friction,
      staticFriction: friction,
      restitution,
      restitutionCombine: combine,
    };
    const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
    body.shape = shape;
    ownedMeshes.push(mesh);
    ownedShapes.push(shape);
    ownedBodies.push(body);
  }

  addStaticCollider(
    'hb-pipe-collider',
    pipeIndices,
    0,
    0,
    PhysicsMaterialCombineMode.MULTIPLY,
  );
  addStaticCollider(
    'hb-up-loop-collider',
    loopIndices,
    0.02,
    0,
    PhysicsMaterialCombineMode.MULTIPLY,
  );
  addStaticCollider(
    'hb-floor-collider',
    floorIndices,
    0.38,
    0.0,
    PhysicsMaterialCombineMode.MULTIPLY,
  );
  addStaticCollider(
    'hb-wall-collider',
    wallIndices,
    0.14,
    0.25,
    PhysicsMaterialCombineMode.MAXIMUM,
  );

  const propAngles = new Map<number, number>();
  const propHeights = new Map<number, number>();
  const neonColliders = new Map<
    number,
    { body: PhysicsBody; shape: PhysicsShapeMesh }
  >();

  // Animated kinematic props (e.g. Level 2 drawbridge hinged at local origin).
  // Moving props use their original triangle geometry; no enlarged box deck.
  const cylinderBodies = new Set<PhysicsBody>();
  const animatedColliders: {
    readonly mesh: Mesh;
    readonly body: PhysicsBody;
    readonly originVec: Vector3;
    readonly index: number;
    readonly motion: HamsterballPropMotion;
    readonly yaw?: number;
  }[] = [];
  for (let pIdx = 0; pIdx < movingProps.length; pIdx++) {
    const prop = movingProps[pIdx]!;
    // As in Marble Madness level 2, the simulation owns analytic bridge support.
    // A moving triangle shell would launch marbles as the deck rises.
    if (
      prop.motion === 'drawbridge' ||
      !prop.world.batches.some((b) => !b.noCollide && b.indices.length > 0)
    )
      continue;
    const mesh = new Mesh(`hb-moving-prop-col-${pIdx}`, scene);
    const originVec = new Vector3(prop.origin.x, prop.origin.y, prop.origin.z);
    mesh.position.copyFrom(originVec);
    mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(
      prop.yaw ?? 0,
      0,
      0,
    );
    mesh.isVisible = false;
    mesh.isPickable = false;
    mesh.computeWorldMatrix(true);
    const data = new VertexData();
    data.positions = prop.world.positions;
    data.indices = prop.world.batches
      .filter((batch) => !batch.noCollide)
      .flatMap((batch) => [...batch.indices]);
    data.applyToMesh(mesh);
    const shape = new PhysicsShapeMesh(mesh, scene);
    // Swirl transport is explicit; secret steps keep ordinary ground traction.
    // Neither support may amplify an edge contact into a launch. MULTIPLY
    // overrides the sphere's MAXIMUM restitution mode.
    const isSecret = prop.motion === 'secret' || prop.motion === 'secretUnlock';
    const isGroundSupport =
      isSecret ||
      prop.motion.startsWith('neon') ||
      prop.motion === 'upLifter' ||
      prop.motion === 'upTimeButton';
    shape.material =
      prop.motion.startsWith('neon') ||
      prop.motion === 'upLifter' ||
      prop.motion === 'upTimeButton' ||
      prop.motion === 'upSpeedCylinder' ||
      prop.motion === 'swirl' ||
      prop.motion === 'arenaSwirl' ||
      prop.motion === 'waterwheel' ||
      prop.motion.startsWith('tower') ||
      prop.motion === 'secret' ||
      prop.motion === 'secretUnlock'
        ? {
            friction: isGroundSupport ? 0.38 : 0,
            staticFriction: isGroundSupport ? 0.38 : 0,
            restitution: 0,
            frictionCombine: isGroundSupport
              ? PhysicsMaterialCombineMode.MINIMUM
              : PhysicsMaterialCombineMode.MULTIPLY,
            restitutionCombine: PhysicsMaterialCombineMode.MULTIPLY,
          }
        : {
            friction: 0.35,
            staticFriction: 0.35,
            restitution: 0.55,
            restitutionCombine: PhysicsMaterialCombineMode.MAXIMUM,
          };
    const body = new PhysicsBody(
      mesh,
      prop.motion.startsWith('neon') ||
        prop.motion === 'upLifter' ||
        prop.motion === 'upTimeButton' ||
        prop.motion === 'upSpeedCylinder' ||
        prop.motion === 'swirl' ||
        prop.motion === 'arenaSwirl' ||
        prop.motion === 'secret' ||
        prop.motion === 'secretUnlock'
        ? PhysicsMotionType.STATIC
        : PhysicsMotionType.ANIMATED,
      false,
      scene,
    );
    body.shape = shape;
    if (prop.motion === 'upSpeedCylinder') cylinderBodies.add(body);
    if (prop.motion === 'neonFloor' || prop.motion.startsWith('expert'))
      neonColliders.set(pIdx, { body, shape });
    ownedMeshes.push(mesh);
    ownedShapes.push(shape);
    ownedBodies.push(body);
    // The round plate has a stationary support shell. Its native rule carries
    // the player explicitly; spinning a tessellated Havok shell ratchets its rim
    // into the sphere and injects vertical impulses absent from that rule.
    if (
      prop.motion !== 'neonFloor' &&
      prop.motion !== 'upSpeedCylinder' &&
      prop.motion !== 'swirl' &&
      prop.motion !== 'arenaSwirl' &&
      prop.motion !== 'secret' &&
      prop.motion !== 'secretUnlock'
    )
      animatedColliders.push({
        mesh,
        body,
        originVec,
        motion: prop.motion,
        yaw: prop.yaw ?? 0,
        index: pIdx,
      });
  }

  const spawns: Vec3[] = twoPlayers
    ? [
        {
          x: world.spawn2P[0].x,
          y: world.spawn2P[0].y + 0.35,
          z: world.spawn2P[0].z,
        },
        {
          x: world.spawn2P[1].x,
          y: world.spawn2P[1].y + 0.35,
          z: world.spawn2P[1].z,
        },
      ]
    : [{ x: world.spawn1P.x, y: world.spawn1P.y + 0.35, z: world.spawn1P.z }];

  const marbleMeshes: Mesh[] = [];
  const marbleBodies: PhysicsBody[] = [];
  const contacts: Map<PhysicsBody, boolean>[] = [];
  const stepContacts: boolean[] = [];
  const supportNormals: Map<PhysicsBody, Vector3>[] = [];
  const normalMarbleShapes: PhysicsShape[] = [];
  const smallMarbleShapes: Array<PhysicsShapeSphere | undefined> = [];
  const marbleRadii = spawns.map((): number => REMASTER_PHYSICS.marbleRadius);
  const gravityModes = spawns.map((): HamsterballGravityMode => 'NORMAL');
  const removeContactObservers: (() => void)[] = [];
  for (let i = 0; i < spawns.length; i++) {
    const s = spawns[i]!;
    const sphere = CreateSphere(
      `hb-phys-marble-${i}`,
      { diameter: REMASTER_PHYSICS.marbleRadius * 2, segments: 12 },
      scene,
    );
    sphere.isVisible = false;
    sphere.isPickable = false;
    sphere.position.set(s.x, s.y, s.z);
    const agg = new PhysicsAggregate(
      sphere,
      PhysicsShapeType.SPHERE,
      { mass: 1.0, restitution: 0.25, friction: 0.42 },
      scene,
    );
    agg.body.setLinearDamping(0.48);
    agg.body.setAngularDamping(0.42);
    agg.body.setMotionType(PhysicsMotionType.ANIMATED);
    marbleMeshes.push(sphere);
    marbleBodies.push(agg.body);
    normalMarbleShapes.push(agg.shape);
    const contactMap = new Map<PhysicsBody, boolean>();
    contacts.push(contactMap);
    stepContacts.push(false);
    const normals = new Map<PhysicsBody, Vector3>();
    supportNormals.push(normals);
    agg.body.setCollisionCallbackEnabled(true);
    agg.body.setCollisionEndedCallbackEnabled(true);
    const collision = agg.body.getCollisionObservable(),
      ended = agg.body.getCollisionEndedObservable();
    const onCollision = collision.add((event) => {
      stepContacts[i] = true;
      const other =
        event.collider === agg.body ? event.collidedAgainst : event.collider;
      const mode = gravityModes[i]!;
      const support = isGravitySupport(
        mode,
        sphere.position,
        marbleRadii[i]!,
        event.normal,
        event.point,
      );
      contactMap.set(other, support);
      if (usesNativeInertia && support && event.normal) {
        let normal = normals.get(other);
        if (!normal) {
          normal = Vector3.Zero();
          normals.set(other, normal);
        }
        normal
          .copyFrom(event.normal)
          .scaleInPlace(gravityUpDot(mode, event.normal) < 0 ? -1 : 1);
      } else normals.delete(other);
    });
    const onEnded = ended.add((event) => {
      const other =
        event.collider === agg.body ? event.collidedAgainst : event.collider;
      contactMap.delete(other);
      normals.delete(other);
    });
    removeContactObservers.push(() => {
      collision.remove(onCollision);
      ended.remove(onEnded);
      contactMap.clear();
      normals.clear();
    });
    ownedMeshes.push(sphere);
    ownedAggregates.push(agg);
  }

  // Original BADBALL reset (0x407322): radius 35, mass 6, restitution 0.5.
  const badBallRadius = 35 * 0.025;
  const badBallMeshes: Mesh[] = [];
  const badBallBodies: PhysicsBody[] = [];
  for (const [index, spec] of world.badBalls.entries()) {
    const mesh = CreateSphere(
      `hb-phys-badball-${index}`,
      { diameter: badBallRadius * 2, segments: 16 },
      scene,
    );
    mesh.isVisible = false;
    mesh.position.set(
      spec.home.x + 0.125,
      spec.home.y + badBallRadius,
      spec.home.z + 0.125,
    );
    const aggregate = new PhysicsAggregate(
      mesh,
      PhysicsShapeType.SPHERE,
      { mass: 6, restitution: 0.5, friction: 0.2 },
      scene,
    );
    aggregate.body.setLinearDamping(0.48);
    aggregate.body.setMotionType(PhysicsMotionType.ANIMATED);
    badBallMeshes.push(mesh);
    badBallBodies.push(aggregate.body);
    ownedMeshes.push(mesh);
    ownedAggregates.push(aggregate);
  }

  const tmpForce = Vector3.Zero();
  const tmpVel = Vector3.Zero();
  const tmpPropQuat = Quaternion.Identity();
  const rampRayFrom = Vector3.Zero(),
    rampRayTo = Vector3.Zero();
  const rampRay = new PhysicsRaycastResult();
  const steeringPoint = Vector3.Zero();
  const steeringNormal = Vector3.Zero(),
    commandWorld = Vector3.Zero();
  const rampProbeFractions = [0, 1, -1] as const;
  const rampNormal = Vector3.Zero();
  const rampQueries = marbleBodies.map((body) => ({ ignoreBody: body }));
  const MAX_XZ_SPEED = 11.2;
  const trapLaunched = spawns.map(() => false);
  const nativeSpeedLimits = spawns.map((): number => MAX_XZ_SPEED);
  const pendingPlayerForces = spawns.map(() => Vector3.Zero());
  const inertiaCaps = spawns.map(() => 5);
  const inertias = spawns.map(() => 5);
  const chargingCylinder = spawns.map(() => false);
  const inertiaRemainders = spawns.map(() => 0);
  let propTime = 0;
  const expertPoses = new Map<number, ExpertPose>();

  function setMarbleSmall(index: 0 | 1, small: boolean) {
    const body = marbleBodies[index],
      normal = normalMarbleShapes[index];
    if (!body || !normal) return;
    if (small && !smallMarbleShapes[index]) {
      const shape = new PhysicsShapeSphere(
        Vector3.Zero(),
        UP_VACUUM_EXIT_RADIUS,
        scene,
      );
      if (normal.material) shape.material = normal.material;
      smallMarbleShapes[index] = shape;
    }
    body.shape = small ? smallMarbleShapes[index]! : normal;
    marbleRadii[index] = small
      ? UP_VACUUM_EXIT_RADIUS
      : REMASTER_PHYSICS.marbleRadius;
    contacts[index]?.clear();
  }
  return {
    readBadBall(index) {
      const pos = badBallMeshes[index]!.position;
      return { x: pos.x, y: pos.y - badBallRadius, z: pos.z };
    },
    steerBadBall(index, x, z) {
      const body = badBallBodies[index]!;
      if (body.getMotionType() !== PhysicsMotionType.DYNAMIC) return;
      // Native acceleration input = 0.2 source units/update. Havok uses seconds.
      const force = ((0.2 * 0.025) / HAMSTERBALL_TICK_SECONDS ** 2) * 6;
      tmpForce.set(x * force, 0, z * force);
      body.applyForce(tmpForce, badBallMeshes[index]!.position);
    },
    resetBadBalls() {
      badBallBodies.forEach((body, index) => {
        const home = world.badBalls[index]!.home;
        body.disablePreStep = false;
        badBallMeshes[index]!.position.set(
          home.x + 0.125,
          home.y + badBallRadius,
          home.z + 0.125,
        );
        body.setLinearVelocity(Vector3.ZeroReadOnly);
        body.setAngularVelocity(Vector3.ZeroReadOnly);
        body.setMotionType(PhysicsMotionType.ANIMATED);
      });
    },
    setBadBallsActive(active) {
      for (const body of badBallBodies)
        body.setMotionType(
          active ? PhysicsMotionType.DYNAMIC : PhysicsMotionType.ANIMATED,
        );
    },
    setHamsterballMarbleSmall: setMarbleSmall,
    setHamsterballGravityMode(index, mode) {
      if (!isOddRace || !marbleBodies[index] || gravityModes[index] === mode)
        return;
      gravityModes[index] = mode;
      contacts[index]!.clear();
      supportNormals[index]!.clear();
      stepContacts[index] = false;
      pendingPlayerForces[index]!.setAll(0);
    },
    setHamsterballCylinderPassenger(index, active) {
      chargingCylinder[index] = active;
    },
    setHamsterballInertia(index, cap) {
      if (usesNativeInertia) {
        inertiaCaps[index] = cap;
      }
    },
    setHamsterballPropPose(index, pose) {
      expertPoses.set(index, pose);
    },
    setHamsterballPropSolid(index, solid) {
      const col = neonColliders.get(index);
      if (col && (col.body.shape !== null) !== solid)
        col.body.shape = solid ? col.shape : null;
    },
    setHamsterballPropHeight(index, offset) {
      propHeights.set(index, offset);
    },
    setHamsterballPropAngle(index, radians) {
      propAngles.set(index, radians);
    },
    resetHamsterballProps() {
      expertPoses.clear();
      propAngles.clear();
      propHeights.clear();
      for (const { body, shape } of neonColliders.values()) body.shape = shape;
      propTime = 0;
    },
    step(dt: number): void {
      stepContacts.fill(false);
      if (animatedColliders.length > 0) {
        propTime += dt;
        for (const col of animatedColliders) {
          const pose = expertPoses.get(col.index);
          if (pose) {
            col.body.disablePreStep = false;
            col.mesh.position.set(
              pose.position.x,
              pose.position.y,
              pose.position.z,
            );
            Quaternion.RotationYawPitchRollToRef(
              pose.yaw,
              pose.pitch,
              pose.roll,
              col.mesh.rotationQuaternion!,
            );
            col.body.setAngularVelocity(Vector3.ZeroReadOnly);
            col.body.setLinearVelocity(Vector3.ZeroReadOnly);
            continue;
          }
          const angle = col.motion.startsWith('tower')
            ? (propAngles.get(col.index) ?? 0)
            : col.motion === 'drawbridge'
              ? computeDrawbridgeAngle(propTime)
              : level3PropAngle(col.motion, propTime, col.index);
          Quaternion.RotationYawPitchRollToRef(
            (col.yaw ?? 0) + (col.motion === 'swirl' ? angle : 0),
            col.motion === 'waterwheel' ||
              (col.motion.startsWith('tower') &&
                col.motion !== 'towerDrawbridge' &&
                col.motion !== 'towerMace')
              ? angle
              : 0,
            col.motion === 'drawbridge' ||
              col.motion === 'towerDrawbridge' ||
              col.motion === 'towerMace' ||
              col.motion === 'tipper'
              ? angle
              : 0,
            tmpPropQuat,
          );
          if (
            col.motion === 'neonPlatform' ||
            col.motion === 'upLifter' ||
            col.motion === 'upTimeButton' ||
            col.motion === 'waterwheel' ||
            col.motion.startsWith('tower')
          ) {
            // Native mechanisms replace their pose directly. TELEPORT prevents
            // Havok from synthesizing a launch from their prescribed displacement.
            col.body.disablePreStep = false;
            if (
              col.motion === 'neonPlatform' ||
              col.motion === 'upLifter' ||
              col.motion === 'upTimeButton'
            )
              col.mesh.position.y =
                col.originVec.y + (propHeights.get(col.index) ?? 0);
            col.mesh.rotationQuaternion!.copyFrom(tmpPropQuat);
            col.body.setAngularVelocity(Vector3.ZeroReadOnly);
            col.body.setLinearVelocity(Vector3.ZeroReadOnly);
          } else col.body.setTargetTransform(col.originVec, tmpPropQuat);
        }
      }
      const engine = scene.getPhysicsEngine();
      if (engine) {
        if (usesNativeInertia)
          for (const [index, force] of pendingPlayerForces.entries()) {
            // Havok applyForce uses the plugin's fixed time step (1/60), not
            // this simulation step. Integrate once with the actual dt instead.
            const mode = gravityModes[index]!;
            let support: Vector3 | undefined;
            let onCylinder = false;
            for (const [body, normal] of supportNormals[index]!) {
              if (
                !support ||
                gravityUpDot(mode, normal) > gravityUpDot(mode, support)
              )
                support = normal;
              onCylinder ||= cylinderBodies.has(body);
            }
            inertiaRemainders[index]! += dt;
            const inertiaTicks = Math.floor(
              (inertiaRemainders[index]! + 1e-10) / HAMSTERBALL_TICK_SECONDS,
            );
            inertiaRemainders[index]! -=
              inertiaTicks * HAMSTERBALL_TICK_SECONDS;
            marbleBodies[index]!.getLinearVelocityToRef(tmpVel);
            // Contact events can report the flat floor while the sphere rests
            // against a ramp seam. Probe its footprint, not only the last contact.
            gravityLocalToWorld(commandWorld, mode, force.x, 0, force.z);
            const command = Math.hypot(force.x, force.z);
            if (support && command > 0 && tmpVel.length() <= 11.2) {
              const mesh = marbleMeshes[index]!;
              for (const fraction of rampProbeFractions) {
                const offset = fraction * marbleRadii[index]!;
                rampRayFrom.set(
                  mesh.position.x + (commandWorld.x / command) * offset,
                  mesh.position.y + (commandWorld.y / command) * offset,
                  mesh.position.z + (commandWorld.z / command) * offset,
                );
                const down = hamsterballGravityDirection(mode);
                rampRayTo.copyFrom(rampRayFrom);
                rampRayFrom.addInPlaceFromFloats(
                  -down.x * 0.2,
                  -down.y * 0.2,
                  -down.z * 0.2,
                );
                rampRayTo.addInPlaceFromFloats(
                  down.x * (marbleRadii[index]! + 0.3),
                  down.y * (marbleRadii[index]! + 0.3),
                  down.z * (marbleRadii[index]! + 0.3),
                );
                plugin.raycast(
                  rampRayFrom,
                  rampRayTo,
                  rampRay,
                  rampQueries[index],
                );
                const normal = rampRay.hitNormalWorld;
                if (
                  rampRay.hasHit &&
                  rampRay.body &&
                  ownedBodies.includes(rampRay.body) &&
                  Math.abs(gravityUpDot(mode, normal)) > 0.7 &&
                  Math.abs(gravityUpDot(mode, normal)) < 0.9995
                ) {
                  rampNormal
                    .copyFrom(normal)
                    .scaleInPlace(gravityUpDot(mode, normal) < 0 ? -1 : 1);
                  support = rampNormal;
                  break;
                }
              }
            }
            // Fast native launches retain the free-flight branch through the
            // loop; Havok's rotating contacts are not native contact records.
            const supported =
              !!support &&
              !chargingCylinder[index] &&
              tmpVel.length() <= MAX_XZ_SPEED;
            for (let tick = 0; tick < inertiaTicks; tick++)
              inertias[index] = stepUpInertia(
                inertias[index]!,
                inertiaCaps[index]!,
                supported,
                commandWorld.x,
                commandWorld.z,
              );
            marbleBodies[index]!.setGravityFactor(
              isOddRace
                ? 0
                : upInertiaAcceleration(inertias[index]!) /
                    upInertiaAcceleration(0.25),
            );
            gravitySteeringForce(
              tmpForce,
              steeringNormal,
              mode,
              force.x,
              force.z,
              chargingCylinder[index] || onCylinder ? undefined : support,
              tmpVel.length(),
            );
            tmpForce.scaleInPlace(dt);
            steeringPoint.copyFrom(marbleMeshes[index]!.position);
            if (
              marbleBodies[index]!.getMotionType() === PhysicsMotionType.DYNAMIC
            ) {
              marbleBodies[index]!.applyImpulse(tmpForce, steeringPoint);
            }
            force.setAll(0);
          }
        let maxSpeed = 0;
        for (const body of marbleBodies) {
          body.getLinearVelocityToRef(tmpVel);
          maxSpeed = Math.max(maxSpeed, tmpVel.length());
        }
        const substeps = hamsterballFastMotionSubsteps(
          dt,
          maxSpeed,
          REMASTER_PHYSICS.marbleRadius,
        );
        for (let n = 0; n < substeps; n++) {
          if (isOddRace)
            for (const [index, body] of marbleBodies.entries()) {
              if (body.getMotionType() !== PhysicsMotionType.DYNAMIC) continue;
              const down = hamsterballGravityDirection(gravityModes[index]!);
              const impulse =
                (upInertiaAcceleration(inertias[index]!) * dt) / substeps;
              tmpForce.set(
                down.x * impulse,
                down.y * impulse,
                down.z * impulse,
              );
              body.applyImpulse(tmpForce, marbleMeshes[index]!.position);
            }
          engine._step(dt / substeps);
        }
      }
      for (const [index, body] of marbleBodies.entries()) {
        body.getLinearVelocityToRef(tmpVel);
        let changed = false;
        const xzSpeed = Math.hypot(tmpVel.x, tmpVel.z);
        if (trapLaunched[index] && Math.abs(tmpVel.y) < 0.25)
          trapLaunched[index] = false;

        const limit = nativeSpeedLimits[index] ?? MAX_XZ_SPEED;
        nativeSpeedLimits[index] = usesNativeInertia
          ? upMomentumSpeedLimit(limit, tmpVel, MAX_XZ_SPEED)
          : Math.max(MAX_XZ_SPEED, Math.min(limit, xzSpeed));
        // Expert's authored descent must retain gravity-generated momentum.
        // The ordinary presentation cap erases the final ramp's launch energy;
        // native0x406390 inertia and fast collision substeps own this flight.
        if (
          !isExpertRace &&
          !isOddRace &&
          !trapLaunched[index] &&
          xzSpeed > limit
        ) {
          const scale = limit / xzSpeed;
          tmpVel.x *= scale;
          tmpVel.z *= scale;
          changed = true;
        }
        if (
          !isExpertRace &&
          !isOddRace &&
          tmpVel.y < -28 &&
          !(usesNativeInertia && limit > MAX_XZ_SPEED)
        ) {
          tmpVel.y = -28;
          changed = true;
        }
        if (changed) {
          body.setLinearVelocity(tmpVel);
        }
      }
    },

    readMarble(index: 0 | 1): PhysicsMarbleSnapshot {
      const body = marbleBodies[index] ?? marbleBodies[0]!;
      const mesh = marbleMeshes[index] ?? marbleMeshes[0]!;
      body.getLinearVelocityToRef(tmpVel);
      const contactMap = contacts[index] ?? contacts[0]!;
      let grounded = false;
      for (const support of contactMap.values()) grounded ||= support;
      return {
        position: {
          x: mesh.position.x,
          y: mesh.position.y - marbleRadii[index]!,
          z: mesh.position.z,
        },
        velocity: { x: tmpVel.x, y: tmpVel.y, z: tmpVel.z },
        grounded,
        // A fast native launch can touch and leave a surface within one frame.
        // Its native airborne timer still resets on that transient collision.
        hasContact:
          contactMap.size > 0 ||
          (usesNativeInertia && stepContacts[index] === true),
        impactSpeed: 0,
      };
    },

    applyPlayerForce(index: 0 | 1, fx: number, fz: number) {
      const body = marbleBodies[index];
      if (!body || body.getMotionType() !== PhysicsMotionType.DYNAMIC) return;
      if (usesNativeInertia) {
        pendingPlayerForces[index]!.set(fx, 0, fz);
        return;
      }
      tmpForce.set(fx * 18.5, 0, fz * 18.5);
      body.applyForce(tmpForce, marbleMeshes[index]!.position);
    },

    teleportMarble(index: 0 | 1, pos3: Vec3) {
      setMarbleSmall(index, false);
      nativeSpeedLimits[index] = MAX_XZ_SPEED;
      pendingPlayerForces[index]?.setAll(0);
      inertias[index] = 5;
      inertiaRemainders[index] = 0;
      chargingCylinder[index] = false;
      inertiaCaps[index] = 5;
      gravityModes[index] = 'NORMAL';
      const body = marbleBodies[index];
      const mesh = marbleMeshes[index];
      if (!body || !mesh) return;
      if (usesNativeInertia) body.setGravityFactor(isOddRace ? 0 : 20);
      trapLaunched[index] = false;
      contacts[index]?.clear();
      stepContacts[index] = false;
      supportNormals[index]?.clear();
      body.disablePreStep = false;
      mesh.position.set(pos3.x, pos3.y + marbleRadii[index]!, pos3.z);
      body.setLinearVelocity(Vector3.ZeroReadOnly);
      body.setAngularVelocity(Vector3.ZeroReadOnly);
    },

    setMarblePosition(index: 0 | 1, pos3: Vec3) {
      const body = marbleBodies[index];
      const mesh = marbleMeshes[index];
      if (!body || !mesh) return;
      body.disablePreStep = false;
      mesh.position.set(pos3.x, pos3.y + marbleRadii[index]!, pos3.z);
    },

    setMarbleKinematic(index: 0 | 1, kinematic: boolean) {
      const body = marbleBodies[index];
      if (!body) return;
      body.setMotionType(
        kinematic ? PhysicsMotionType.ANIMATED : PhysicsMotionType.DYNAMIC,
      );
    },

    setMarbleVelocity(index: 0 | 1, vel: Vec3) {
      const body = marbleBodies[index];
      if (!body) return;
      if (vel.y > 30) trapLaunched[index] = true;
      // Explicit native bumper/prop velocities may exceed the ordinary input cap.
      nativeSpeedLimits[index] = Math.max(
        MAX_XZ_SPEED,
        Math.hypot(vel.x, vel.z),
      );
      if (usesNativeInertia && Math.hypot(vel.x, vel.y, vel.z) > MAX_XZ_SPEED) {
        chargingCylinder[index] = false;
        inertias[index] = inertiaCaps[index]!;
        body.setGravityFactor(
          isOddRace
            ? 0
            : upInertiaAcceleration(inertias[index]!) /
                upInertiaAcceleration(0.25),
        );
      }
      tmpVel.set(vel.x, vel.y, vel.z);
      body.setLinearVelocity(tmpVel);
    },

    setMarbleSurface() {
      // Surface friction variations can be added for ice/glue in Levels 2+.
    },

    dispose() {
      for (const remove of removeContactObservers) remove();
      removeContactObservers.length = 0;
      for (const agg of ownedAggregates) agg.dispose();
      for (const body of ownedBodies) body.dispose();
      for (const shape of ownedShapes) shape.dispose();
      for (const shape of smallMarbleShapes) shape?.dispose();
      for (const mesh of ownedMeshes) mesh.dispose();
      scene.disablePhysicsEngine();
    },
  };
}
