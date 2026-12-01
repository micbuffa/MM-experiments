import type { Vec3 } from '../levels/remasterLevel';
import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';

export interface TarPatch {
  normal: { x: number; y: number; z: number };
  remaining: number;
  low: boolean;
}
export interface TarMark {
  readonly position: Vec3;
  readonly size: number;
  hold: number;
  sink: number;
}
/** Native coating: 3/contact, cap30, six lower-hemisphere entries. */
export function createHamsterballTar(random: () => number) {
  const patches: TarPatch[] = [],
    marks: TarMark[] = [];
  const rotation = { x: 0, y: 0, z: 0, w: 1 };
  let remainder = 0;
  function clearShell() {
    patches.length = 0;
    rotation.x = rotation.y = rotation.z = 0;
    rotation.w = 1;
  }
  return {
    patches,
    marks,
    rotation,
    clearShell,
    reset() {
      clearShell();
      marks.length = 0;
      remainder = 0;
    },
    touch() {
      for (let i = 0; i < 3 && patches.length < 30; i++) {
        const x = random() * 2 - 1,
          y = random() * 2 - 1,
          z = random() * 2 - 1;
        const length = Math.hypot(x, y, z);
        patches.push({
          normal:
            length > 1e-8
              ? { x: x / length, y: y / length, z: z / length }
              : { x: 0, y: -1, z: 0 },
          remaining: 6,
          low: false,
        });
      }
    },
    step(
      dt: number,
      position: Vec3,
      velocity: Vec3,
      grounded: boolean,
      radius: number,
    ) {
      remainder += Math.max(0, dt);
      while (remainder + 1e-9 >= HAMSTERBALL_TICK_SECONDS) {
        remainder -= HAMSTERBALL_TICK_SECONDS;
        const speed = Math.hypot(velocity.x, velocity.z);
        if (speed > 0.04) {
          const angle = (speed * HAMSTERBALL_TICK_SECONDS) / radius,
            s = Math.sin(angle / 2);
          const x = (velocity.z / speed) * s,
            z = (-velocity.x / speed) * s,
            w = Math.cos(angle / 2);
          const q = rotation;
          const qx = q.x,
            qy = q.y,
            qz = q.z,
            qw = q.w;
          rotation.x = w * qx + x * qw - z * qy;
          rotation.y = w * qy + z * qx - x * qz;
          rotation.z = w * qz + z * qw + x * qy;
          rotation.w = w * qw - x * qx - z * qz;
          const length = Math.hypot(
            rotation.x,
            rotation.y,
            rotation.z,
            rotation.w,
          );
          rotation.x /= length;
          rotation.y /= length;
          rotation.z /= length;
          rotation.w /= length;
          // Rotate the patch normals by the same step as the shell (Rodrigues).
          const ax = velocity.z / speed,
            az = -velocity.x / speed,
            c = Math.cos(angle),
            sn = Math.sin(angle);
          for (const patch of patches) {
            const n = patch.normal,
              dot = ax * n.x + az * n.z;
            const nx = n.x * c - az * n.y * sn + ax * dot * (1 - c);
            const ny = n.y * c + (az * n.x - ax * n.z) * sn;
            const nz = n.z * c + ax * n.y * sn + az * dot * (1 - c);
            n.x = nx;
            n.y = ny;
            n.z = nz;
          }
        }
        let low = 0;
        for (let i = patches.length - 1; i >= 0; i--) {
          const patch = patches[i]!,
            below = patch.normal.y < -0.5;
          if (below) {
            low++;
            if (!patch.low) patch.remaining--;
          }
          patch.low = below;
          if (patch.remaining <= 0) patches.splice(i, 1);
        }
        for (let i = marks.length - 1; i >= 0; i--) {
          const mark = marks[i]!;
          mark.hold--;
          if (mark.hold <= 0) mark.sink = Math.fround(mark.sink + 0.1);
          if (mark.sink > Math.fround(mark.size * 10)) marks.splice(i, 1);
        }
        // Native0x4043c1: 1/5 per update, moving and close to a floor.
        if (
          grounded &&
          low > 0 &&
          speed > 0.125 &&
          Math.floor(random() * 5) === 0
        ) {
          if (marks.length >= 256) marks.shift();
          marks.push({
            position: { ...position },
            hold: 200 + Math.floor(random() * 100),
            size: Math.fround((50 + Math.floor(random() * 50)) / 100),
            sink: 0,
          });
        }
      }
    },
  };
}
