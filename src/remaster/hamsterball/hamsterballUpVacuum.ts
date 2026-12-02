import type { Vec3 } from '../levels/remasterLevel';
import type { MeshWorldMarker } from './parseMeshWorld';
import {
  hamsterballDistance,
  HAMSTERBALL_TICK_SECONDS,
} from './hamsterballMechanics';

export const UP_VACUUM_EXIT_RADIUS = 0.5;
export interface UpVacuum {
  readonly entry: Vec3;
  readonly exit: Vec3;
  readonly direction: Vec3;
}
export interface UpVacuumState {
  player: 0 | 1 | undefined;
  stage: 0 | 1;
  remaining: number;
}
export function initialUpVacuum(): UpVacuumState {
  return { player: undefined, stage: 0, remaining: 116 };
}
export function collectUpVacuums(
  markers: readonly MeshWorldMarker[],
): UpVacuum[] {
  return markers
    .filter((m) => m.name.startsWith('VAC-IN'))
    .map((m) => {
      const suffix = m.name.slice(6);
      const exit = markers.find((p) => p.name === `VAC-OUT${suffix}`)?.position;
      const vector = markers.find(
        (p) => p.name === `VAC-VEC${suffix}`,
      )?.position;
      if (!exit || !vector)
        throw new Error(`Missing VAC-OUT/VAC-VEC pair for ${m.name}`);
      const x = Math.fround(vector.x - exit.x),
        y = Math.fround(vector.y - exit.y),
        z = Math.fround(vector.z - exit.z);
      const length = Math.hypot(x, y, z),
        scale = length > 0 ? 1 / length : 0;
      return {
        entry: m.position,
        exit,
        direction: {
          x: Math.fround(x * scale),
          y: Math.fround(y * scale),
          z: Math.fround(z * scale),
        },
      };
    });
}
/** Native0x449c53: integer approximate XZ distance<30 and absolute Y difference<=50. */
export function upVacuumCanCapture(center: Vec3, entry: Vec3): boolean {
  return (
    hamsterballDistance(center, entry) < 30 * 0.025 &&
    Math.abs(Math.fround(center.y / 0.025) - Math.fround(entry.y / 0.025)) <= 50
  );
}
export function captureUpVacuum(state: UpVacuumState, player: 0 | 1): boolean {
  if (state.player !== undefined) return false;
  state.player = player;
  state.stage = 0;
  state.remaining = 116;
  return true;
}
function sourceAdd(y: number, amount: number): number {
  return Math.fround(Math.fround(y / 0.025) + amount) * 0.025;
}
/** Native0x449d9a:44 small hidden rises,15 guided rises, then authored outlet. */
export function stepUpVacuum(
  state: UpVacuumState,
  center: Vec3,
  vacuum: UpVacuum,
): { position: Vec3; hidden: boolean; released: boolean } {
  if (state.player === undefined)
    return { position: center, hidden: false, released: false };
  if (state.stage === 0) {
    const hidden = state.remaining < 45;
    const position = hidden
      ? { ...center, y: sourceAdd(center.y, 0.25) }
      : center;
    state.remaining--;
    if (state.remaining === 0) {
      state.stage = 1;
      state.remaining = 15;
    }
    return { position, hidden, released: false };
  }
  state.remaining--;
  if (state.remaining === 0) {
    state.player = undefined;
    return { position: vacuum.exit, hidden: false, released: true };
  }
  return {
    position: {
      x: vacuum.entry.x,
      y: sourceAdd(center.y, 6),
      z: vacuum.entry.z,
    },
    hidden: true,
    released: false,
  };
}
export function upVacuumLaunchVelocity(vacuum: UpVacuum): Vec3 {
  const speed = (10 * 0.025) / HAMSTERBALL_TICK_SECONDS;
  return {
    x: vacuum.direction.x * speed,
    y: vacuum.direction.y * speed,
    z: vacuum.direction.z * speed,
  };
}

function shakeSample(random: () => number): number {
  return (
    (Math.floor(random() * 8) % 5) *
    (Math.floor(random() * 2) === 1 ? -0.025 : 0.025)
  );
}
/** Player visual flag2d4: three signed0..4 source-unit offsets, without moving physics. */
export function writeUpVacuumShake(
  out: { x: number; y: number; z: number },
  random: () => number,
): void {
  out.x = shakeSample(random);
  out.y = shakeSample(random);
  out.z = shakeSample(random);
}
