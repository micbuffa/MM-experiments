import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import type { Scene } from '@babylonjs/core/scene';
import type { RemasterSnapshot } from '../engine/remasterSimulation';
import { CHACHABALL_VISUAL_RADIUS } from './createChaChaBall';
import {
  createChomperCameraHold,
  createHamsterballCameraPath,
  sampleHamsterballOpeningToRef,
} from './hamsterballCamera';
import type { ParsedMeshWorld } from './parseMeshWorld';

type CameraSnapshot = Pick<
  RemasterSnapshot,
  'phase' | 'openingProgress' | 'players'
>;

/** Scene owns both cameras; each race view owns its smoothing and mouth hold. */
export function createHamsterballCameras(
  scene: Scene,
  engine: AbstractEngine,
  world: ParsedMeshWorld,
) {
  const upOpening = world.markers.some((m) =>
    m.name.startsWith('SPEEDCYLINDER'),
  )
    ? {
        reverseHeading: true,
        minimumFlyoverY: world.courseBounds.maxY + 8,
        finalHeading: Math.atan2(-19.5, 15.5),
      }
    : undefined;
  const cameras = [
    new FreeCamera('hb-camera', Vector3.Zero(), scene),
    new FreeCamera('hb-camera-2', Vector3.Zero(), scene),
  ];
  const update = cameras.map((cam) => {
    cam.position.set(
      world.spawn1P.x + 11.5,
      world.spawn1P.y + 13,
      world.spawn1P.z - 9,
    );
    cam.fov = (38 * Math.PI) / 180;
    cam.minZ = 0.2;
    cam.maxZ = 450;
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

    const openingPose = { position: desiredPos, target: desiredTarget };

    return (
      snapshot: CameraSnapshot,
      leader: RemasterSnapshot['players'][number],
      dtSeconds: number,
    ) => {
      if (snapshot.phase === 'opening') {
        chomperCameraHold.reset();
        const openingAnchor = leader.position;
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
          engine.getAspectRatio(cam),
          openingPose,
          upOpening,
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
    };
  });
  const full = new Viewport(0, 0, 1, 1),
    left = new Viewport(0, 0, 0.5, 1),
    right = new Viewport(0.5, 0, 0.5, 1);
  const single = [cameras[0]!];
  const arenaFocus =
    world.markers.find((m) => m.name === 'CAMERALOOKAT')?.position ??
    world.spawn1P;
  const arenaTarget = new Vector3(arenaFocus.x, arenaFocus.y, arenaFocus.z);
  scene.activeCamera = cameras[0]!;
  return {
    first: cameras[0]!,
    second: cameras[1]!,
    setFov(degrees: number) {
      for (const camera of cameras)
        camera.fov = (degrees * 0.78 * Math.PI) / 180;
    },
    sync(snapshot: CameraSnapshot, dtSeconds: number) {
      const split = !!snapshot.players[1] && !world.arena;
      cameras[0]!.viewport = split ? left : full;
      cameras[1]!.viewport = right;
      scene.activeCameras = split ? cameras : single;
      for (let i = 0; i < (split ? 2 : 1); i++) {
        const leader = snapshot.players[i];
        if (!leader) continue;
        if (world.arena) {
          cameras[i]!.position.set(
            arenaFocus.x,
            arenaFocus.y + 22,
            arenaFocus.z - 20,
          );
          cameras[i]!.setTarget(arenaTarget);
        } else update[i]!(snapshot, leader, dtSeconds);
      }
    },
  };
}
