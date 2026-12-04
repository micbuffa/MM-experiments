import { arenaSpinnyPose } from './hamsterballArena';
import { nativeBridgePose } from './hamsterballBridge';
import { touchesMousetrap } from './hamsterballMechanics';
import type { Vec3 } from '../levels/remasterLevel';
import { HAMSTERBALL_TICK_SECONDS as TICK } from './hamsterballMechanics';
import type { ParsedMeshWorld } from './parseMeshWorld';

// LockTile's source plane is 0.0542833 below the checker deck; lift the decal
// 0.06 in Babylon rather than allowing the floor to occlude it.
export const SECRET_UNLOCK_TILE_LIFT = 0.06;

export type HamsterballActorKind = 'gluebie' | 'tarBubble' | 'tarSign';
export interface HamsterballActorPose {
  readonly kind: HamsterballActorKind;
  readonly id: number;
  readonly position: Vec3;
  readonly scale: Vec3;
  readonly yaw: number;
  readonly radius: number;
}
export interface TipperState {
  stage: 0 | 1 | 2 | 3;
  angle: number;
  wait: number;
  target: number;
}
export function createTipperState(random: () => number): TipperState {
  return { stage: 0, angle: 0, wait: Math.floor(random() * 100), target: 45 };
}
/** Original 0x43c700: wait → (a+1)*1.05 → 100 updates → a*0.85 → 55 updates. */
export function stepTipper(state: TipperState, random: () => number): boolean {
  switch (state.stage) {
    case 0:
      if (--state.wait > 0) return false;
      state.stage = 1;
      state.target = 45 + Math.floor(random() * 25);
      return true;
    case 1:
      state.angle = Math.fround((state.angle + 1) * 1.05);
      if (state.angle >= state.target) {
        state.angle = state.target;
        state.stage = 2;
        state.wait = 100;
      }
      return false;
    case 2:
      if (--state.wait <= 0) state.stage = 3;
      return false;
    case 3:
      state.angle = Math.fround(state.angle * 0.85);
      if (state.angle <= 1) {
        state.angle = 0;
        state.stage = 0;
        state.wait = 55;
      }
      return false;
  }
}
function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
/** Seekable native cycle, shared by the collider and its visual mesh. */
export function tipperPoseAt(
  seconds: number,
  index: number,
): { angle: number; lastStart: number } {
  const random = seeded(index + 12345),
    state = createTipperState(random);
  let lastStart = -1;
  for (let n = 1; n <= Math.floor(Math.max(0, seconds) / TICK + 1e-7); n++)
    if (stepTipper(state, random)) lastStart = n;
  return { angle: (state.angle * Math.PI) / 180, lastStart };
}
export function level3PropAngle(
  motion: string,
  seconds: number,
  index = 0,
  swirlDegreesPerTick = 0.5,
): number {
  const n = Math.floor(Math.max(0, seconds) / TICK + 1e-7);
  if (motion === 'drawbridge') return nativeBridgePose(seconds).angle;
  if (motion === 'tipper') return tipperPoseAt(seconds, index).angle;
  if (motion === 'waterwheel') return (-n * 0.5 * Math.PI) / 180;
  if (motion === 'arenaSwirl') return arenaSpinnyPose(seconds).angle;
  if (motion === 'swirl') return (n * swirlDegreesPerTick * Math.PI) / 180;
  return 0;
}
/** Native audio context 0x46be80: closest player, linear 0..6000 source units. */
export function hamsterballSoundGain(
  position: Vec3,
  listeners: readonly Vec3[],
): number {
  let distance = Infinity;
  for (const p of listeners)
    distance = Math.min(
      distance,
      Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z),
    );
  return Math.max(0, 1 - distance / 150);
}

interface GluebieState {
  home: Vec3;
  angle: number;
  direction: number;
  squash: number;
  speed: number;
  size: number;
  touched: boolean;
}
interface BubbleState {
  id: number;
  position: Vec3;
  size: number;
  delay: number;
}
/** Original squash 0x43ca70/0x43cd10; random injected, updated at native 11 ms. */
export function createLevel3Actors(
  world: Pick<ParsedMeshWorld, 'markers'>,
  random: () => number,
) {
  const homes = world.markers
    .filter((m) => m.name.toUpperCase().startsWith('GLUEBIE'))
    .map((m) => m.position);
  const bubbleHomes = world.markers
    .filter((m) => m.name.toUpperCase().startsWith('TARBUBBLE'))
    .map((m) => m.position);
  const signs = world.markers.filter(
    (m) => m.name.toUpperCase() === 'SIGN-TARPIT',
  );
  let signStates = signs.map(() => ({ active: false, depth: 7.5 }));
  let gluebies: GluebieState[] = [];
  let bubbles: BubbleState[] = [];
  let remainder = 0,
    nextId = 0;
  function reset() {
    gluebies = homes.map((home) => ({
      home,
      angle: Math.floor(random() * 360),
      direction: random() < 0.5 ? -1 : 1,
      squash: (50 + Math.floor(random() * 50)) / 100,
      speed: 0.005,
      size: (75 + Math.floor(random() * 25)) / 100,
      touched: false,
    }));
    bubbles = [];
    signStates = signs.map(() => ({ active: false, depth: 7.5 }));
    remainder = 0;
    nextId = 0;
  }
  reset();
  return {
    reset,
    touch(id: number) {
      if (gluebies[id]) gluebies[id]!.touched = true;
    },
    step(
      dt: number,
      players: readonly Vec3[] = [],
      sinking: readonly (Vec3 & { readonly radius: number })[] = [],
    ): { position: Vec3; sound: 'bubble1' | 'bubble2' | 'Popup' }[] {
      const pops: { position: Vec3; sound: 'bubble1' | 'bubble2' | 'Popup' }[] =
        [];
      remainder += dt;
      while (remainder + 1e-9 >= TICK) {
        remainder -= TICK;
        if (bubbleHomes.length && Math.floor(random() * 20) === 10)
          bubbles.push({
            id: nextId++,
            position: bubbleHomes[Math.floor(random() * bubbleHomes.length)]!,
            size: 25,
            delay: 25 + Math.floor(random() * 25),
          });
        // Original 0x415550: one-in-15 chance around each sinking sphere.
        for (const p of sinking)
          if (Math.floor(random() * 15) === 1) {
            const x = Math.floor(random() * 100) * (random() < 0.5 ? -1 : 1),
              z = Math.floor(random() * 100) * (random() < 0.5 ? -1 : 1),
              radius =
                p.radius +
                Math.floor(random() * 10) * 0.025 * (random() < 0.5 ? -1 : 1),
              length = Math.hypot(x, z),
              gain = length ? radius / length : 0;
            bubbles.push({
              id: nextId++,
              position: { x: p.x + x * gain, y: p.y, z: p.z + z * gain },
              size: 25,
              delay: 25 + Math.floor(random() * 25),
            });
          }
        // PopupSign 0x450140: activate within 600 raw XZ / 200 raw Y;
        // retract the 300-unit starting offset by 0.85 each update.
        for (const [index, sign] of signs.entries()) {
          const state = signStates[index]!;
          if (state.active) {
            state.depth = Math.fround(state.depth * 0.85);
            if (state.depth < 0.025) state.depth = 0;
          } else if (
            players.some(
              (p) =>
                Math.hypot(p.x - sign.position.x, p.z - sign.position.z) < 15 &&
                Math.abs(p.y - sign.position.y) < 5,
            )
          ) {
            state.active = true;
            pops.push({ position: sign.position, sound: 'Popup' });
          }
        }
        for (const b of bubbles) {
          b.size = Math.fround(b.size * 0.95);
          if (b.size < 0.5) b.size = 0;
          if (b.size === 0 && --b.delay <= 0)
            pops.push({
              position: b.position,
              sound: random() < 0.5 ? 'bubble1' : 'bubble2',
            });
        }
        bubbles = bubbles.filter((b) => b.delay > 0);
        for (const g of gluebies) {
          if (!g.touched) g.angle += g.direction * (g.speed > 0 ? 0.09 : 0.45);
          if (!g.touched) {
            g.squash = Math.fround(g.squash + g.speed);
            if (g.squash >= 1) {
              g.squash = 1;
              g.speed = -(1.75 - g.size) * 0.0065;
            } else if (g.squash <= 0.5) {
              g.squash = 0.5;
              g.speed = (1.75 - g.size) * 0.005;
            }
          }
        }
      }
      // Contacts stay held over all native updates in this render/simulation step.
      for (const g of gluebies) g.touched = false;
      return pops;
    },
    snapshot(): HamsterballActorPose[] {
      return [
        ...gluebies.map((g, id) => {
          const angle = (g.angle * Math.PI) / 180;
          return {
            kind: 'gluebie' as const,
            id,
            position: {
              x: g.home.x + Math.sin(angle) * 1.375,
              y: g.home.y,
              z: g.home.z + Math.cos(angle) * 1.375,
            },
            scale: {
              x: (1.12 - g.squash / 4) * g.size,
              y: g.squash * g.size,
              z: (1.12 - g.squash / 4) * g.size,
            },
            yaw: 0,
            radius: 60 * 0.025 * g.size,
          };
        }),
        ...signs.flatMap((sign, id) =>
          signStates[id]!.active
            ? [
                {
                  kind: 'tarSign' as const,
                  id,
                  position: {
                    ...sign.position,
                    y: sign.position.y - signStates[id]!.depth,
                  },
                  scale: { x: 1, y: 1, z: 1 },
                  yaw: (-sign.rotation.y * Math.PI) / 180,
                  radius: 0,
                },
              ]
            : [],
        ),
        ...bubbles.map((b) => ({
          kind: 'tarBubble' as const,
          id: b.id,
          // Original 0x45c300: fixed 0.35 scale; the decaying field lowers
          // the mesh beneath the surface then raises it, rather than shrinking it.
          position: { ...b.position, y: b.position.y - (b.size + 15) * 0.025 },
          scale: { x: 0.35, y: 0.35, z: 0.35 },
          yaw: 0,
          radius: 0,
        })),
      ];
    },
  };
}

export interface HamsterballNativeProp {
  readonly world: ParsedMeshWorld;
  readonly origin: Vec3;
  readonly motion:
    | 'neonPlatform'
    | 'neonFloor'
    | 'upLifter'
    | 'upTimeButton'
    | 'upSpeedCylinder'
    | 'static'
    | 'drawbridge'
    | 'towerCatapult'
    | 'towerDrawbridge'
    | 'towerMace'
    | 'towerTrapdoor'
    | 'towerTrapdoorReverse'
    | 'towerWindmill'
    | 'tipper'
    | 'waterwheel'
    | 'arenaSwirl'
    | 'swirl'
    | 'secret'
    | 'secretUnlock';
  readonly yaw?: number;
  readonly swirlDegreesPerTick?: number;
  readonly neonDormant?: boolean;
  readonly lifterTravelSource?: number;
  readonly cylinderHeadingDegrees?: number;
}

/** Transform sphere into the same local space as the animated collider. */
export function touchesLevel3Prop(
  center: Vec3,
  radius: number,
  prop: HamsterballNativeProp,
  seconds: number,
  index: number,
  prefix: string,
): boolean {
  const angle = level3PropAngle(
      prop.motion,
      seconds,
      index,
      prop.swirlDegreesPerTick,
    ),
    yaw =
      (prop.yaw ?? 0) +
      (prop.motion === 'swirl' || prop.motion === 'arenaSwirl' ? angle : 0);
  const dx = center.x - prop.origin.x,
    dz = center.z - prop.origin.z;
  let x = Math.cos(yaw) * dx - Math.sin(yaw) * dz,
    y = center.y - prop.origin.y,
    z = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
  if (prop.motion === 'tipper' || prop.motion === 'drawbridge') {
    const px = x;
    x = Math.cos(angle) * x + Math.sin(angle) * y;
    y = -Math.sin(angle) * px + Math.cos(angle) * y;
  }
  if (prop.motion === 'waterwheel') {
    const py = y;
    y = Math.cos(angle) * y + Math.sin(angle) * z;
    z = -Math.sin(angle) * py + Math.cos(angle) * z;
  }
  const mesh = {
    ...prop.world,
    batches: prop.world.batches.filter((batch) =>
      batch.name.toUpperCase().startsWith(prefix),
    ),
  };
  // Match the real Havok contact margin on support faces, as for TARPIT.
  return touchesMousetrap(
    { x, y, z },
    radius + 0.03,
    { x: 0, y: 0, z: 0 },
    0,
    mesh,
  );
}
/** Preserve speed while the plate supplies its native tangent bias. */
export function swirlStep(
  position: Vec3,
  velocity: Vec3,
  origin: Vec3,
  dt: number,
  degreesPerTick = 0.5,
): { position: Vec3; velocity: Vec3; releaseSpeed: number } {
  const angle = (((degreesPerTick * Math.PI) / 180) * dt) / TICK,
    c = Math.cos(angle),
    s = Math.sin(angle),
    x = position.x - origin.x,
    z = position.z - origin.z;
  const nx = c * x + s * z,
    nz = -s * x + c * z,
    tx = nx - x,
    tz = nz - z;
  const tangent = Math.hypot(tx, tz),
    speed = Math.hypot(velocity.x, velocity.y, velocity.z);
  const bias = (((0.1 * 0.025) / TICK) * dt) / TICK;
  const vx = velocity.x + (tangent ? (tx / tangent) * bias : 0),
    vz = velocity.z + (tangent ? (tz / tangent) * bias : 0);
  const norm = Math.hypot(vx, velocity.y, vz),
    factor = norm ? speed / norm : 0;
  return {
    position: { x: origin.x + nx, y: position.y, z: origin.z + nz },
    velocity: { x: vx * factor, y: velocity.y * factor, z: vz * factor },
    releaseSpeed:
      ((Math.floor((tangent / (dt / TICK) / 0.025) * 10000) / 10000) * 0.025) /
      TICK,
  };
}
