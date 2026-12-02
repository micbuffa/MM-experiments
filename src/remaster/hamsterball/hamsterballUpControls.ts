import type { Vec3 } from '../levels/remasterLevel';

/** Native player update0x404876..0x4049f8 projects the ordinary command onto
 * the supporting plane, retaining its gain. No extra uphill force or torque.
 */
export function upRaceSteeringForce(
  out: { x: number; y: number; z: number },
  x: number,
  z: number,
  normal: Vec3 | undefined,
  speed: number,
): void {
  out.x = x * 18.5;
  out.y = 0;
  out.z = z * 18.5;
  if (!normal || normal.y < 0.7 || speed > 11.2) return;
  const dot = out.x * normal.x + out.z * normal.z;
  out.x -= dot * normal.x;
  out.y -= dot * normal.y;
  out.z -= dot * normal.z;
}
