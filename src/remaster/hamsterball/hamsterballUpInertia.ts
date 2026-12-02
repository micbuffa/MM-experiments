import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';
/** Native0x406390..0x40642d, mass25 and solver dt0.01; source acceleration
 * is applied once plus its half-step at0x462f40..0x463011.
 */
export function upInertiaAcceleration(cap: number): number {
  const scalar = Math.fround(
    (Math.fround(cap * Math.fround(3.28)) * 12) /
      Math.fround(25 / Math.fround(4.25)),
  );
  const delta = Math.fround(Math.fround(scalar * Math.fround(0.01)) * 1.5);
  return (delta * 0.025) / HAMSTERBALL_TICK_SECONDS ** 2;
}

/** A vertical loop converts the native launch's speed between axes. */
export function upMomentumSpeedLimit(
  previous: number,
  velocity: { x: number; y: number; z: number },
  ordinaryLimit: number,
): number {
  return Math.max(
    ordinaryLimit,
    Math.min(previous, Math.hypot(velocity.x, velocity.y, velocity.z)),
  );
}

/** Native0x406181..0x40638b: contact halves inertia, otherwise it recovers
 * by1.5, capped by HELP/UNHELP. The native rest test is exactly inputX+inputZ.
 * Call once per native11ms tick, independently of the rendering cadence.
 */
export function stepUpInertia(
  previous: number,
  cap: number,
  supported: boolean,
  x: number,
  z: number,
): number {
  if (supported)
    return Math.max(x + z === 0 ? 1.25 : 0.25, Math.fround(previous * 0.5));
  return Math.min(cap, Math.fround(previous * 1.5));
}
