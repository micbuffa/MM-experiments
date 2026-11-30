import { HAMSTERBALL_TICK_SECONDS as TICK } from './hamsterballMechanics';
/** Native 0x414630: initial 50 updates; thereafter 75 raised, 15 down, 125 flat, 90 up. */
export function nativeBridgePose(seconds: number): {
  angle: number;
  rising: boolean;
} {
  const n = Math.floor(Math.max(0, seconds) / TICK + 1e-7);
  if (n <= 50) return { angle: -Math.PI / 4, rising: false };
  const phase = n <= 280 ? n - 50 : (n - 280 + 230) % 305;
  if (phase <= 15)
    return { angle: (-(45 - 3 * phase) * Math.PI) / 180, rising: false };
  if (phase <= 140) return { angle: 0, rising: false };
  if (phase <= 230)
    return {
      angle: (-(phase - 140) * 0.5 * Math.PI) / 180,
      rising: phase < 230,
    };
  return { angle: -Math.PI / 4, rising: false };
}
export function nativeBridgeSounds(
  from: number,
  to: number,
): ('BridgeSlam' | 'GearClank')[] {
  const events: ('BridgeSlam' | 'GearClank')[] = [];
  for (
    let n = Math.floor(Math.max(0, from) / TICK + 1e-7) + 1;
    n <= Math.floor(Math.max(0, to) / TICK + 1e-7);
    n++
  ) {
    const phase = n <= 280 ? n - 50 : (n - 280 + 230) % 305;
    if (phase === 15) events.push('BridgeSlam');
    if (phase > 140 && phase < 230 && (phase - 140) % 14 === 0)
      events.push('GearClank');
  }
  return events;
}

/** Analytic deck support, following the Marble Madness level-2 bridge strategy.
 * Coordinates are yaw-local, feet rather than sphere center. No animated collider
 * is allowed to inject angular velocity into a supported marble. */
export function resolveBridgeSupport(
  position: { x: number; y: number; z: number },
  velocity: { x: number; y: number; z: number },
  deck: { minX: number; maxX: number; minZ: number; maxZ: number; top: number },
  angle: number,
  wasSupported: boolean,
  dt: number,
): { supported: boolean; blocked: boolean; height: number; vx: number } | null {
  const c = Math.cos(angle),
    left = deck.minX * c;
  if (position.z < deck.minZ || position.z > deck.maxZ) return null;
  const edgeHeight = deck.top + Math.sin(angle) * deck.minX;
  if (position.x < left) {
    if (
      position.x >= left - 0.675 &&
      position.x < left &&
      velocity.x > 0 &&
      position.y < edgeHeight - 0.35 &&
      position.y >= deck.top - 0.85
    )
      return {
        supported: false,
        blocked: true,
        height: deck.top,
        vx: -Math.min(2, Math.max(0.5, velocity.x * 0.3)),
      };
    return null;
  }
  if (position.x > deck.maxX * c) return null;
  const height = deck.top + position.x * Math.tan(angle);
  if (
    !wasSupported &&
    (position.y > height + 0.35 || position.y < height - 0.85)
  )
    return null;
  return {
    supported: true,
    blocked: false,
    height,
    vx: velocity.x + 30 * Math.abs(Math.sin(angle) * c) * dt,
  };
}
