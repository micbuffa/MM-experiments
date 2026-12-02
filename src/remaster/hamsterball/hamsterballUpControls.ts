import type { Vec3 } from '../levels/remasterLevel';

/** Presentation adaptation: normal controls on flat ground/air; uphill help only
 * while rolling slowly against a supported slope. Never add slope assistance to a fast native launch.
 */
export function upRaceSteeringForce(
  out: { x: number; y: number; z: number },
  x: number,
  z: number,
  normal: Vec3 | undefined,
  speed: number,
  gravity: number,
): void {
  out.x = x * 18.5;
  out.y = 0;
  out.z = z * 18.5;
  if (!normal || normal.y < 0.7 || normal.y > 0.9995 || speed > 11.2) return;
  const uphill = -(x * normal.x + z * normal.z);
  if (uphill <= 0) return;
  const grade = Math.hypot(normal.x, normal.z);
  const strength = Math.min(1, uphill / grade / 0.08);
  const assist = (gravity / normal.y) * strength;
  out.x -= normal.x * assist;
  out.z -= normal.z * assist;
}
