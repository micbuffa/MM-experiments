import type { ParsedMeshWorld } from './parseMeshWorld';
export interface HamsterballArenaState {
  readonly clock: number;
  readonly remainder: number;
  readonly scores: readonly [number, number];
  readonly suddenDeath: boolean;
  readonly winner: 1 | 2 | undefined;
}
export function createHamsterballArenaState(
  seconds = 60,
): HamsterballArenaState {
  if (!Number.isFinite(seconds) || seconds <= 0)
    throw new Error('Invalid arena duration');
  return {
    clock: Math.round(seconds * 100),
    remainder: 0,
    scores: [0, 0],
    suddenDeath: false,
    winner: undefined,
  };
}
/** Original 0x423800: every other active marble gains a point on an elimination.
 * 0x423900 selects the highest score at expiry; ties continue until separated.
 * Counter displayed in hundredths; the browser clock is injected in seconds.
 */
export function stepHamsterballArena(
  state: HamsterballArenaState,
  dt: number,
  eliminated: readonly (0 | 1)[],
  alive: readonly boolean[],
  frozen = false,
): HamsterballArenaState {
  if (!Number.isFinite(dt) || dt < 0) throw new Error('Invalid arena delta');
  if (state.winner) return state;
  const scores: [number, number] = [...state.scores];
  for (const player of new Set(eliminated)) {
    const other = player === 0 ? 1 : 0;
    if (alive[other]) scores[other]++;
  }
  const time = frozen ? state.remainder : state.remainder + dt * 100;
  const ticks = Math.floor(time + 1e-7),
    clock = Math.max(0, state.clock - ticks);
  const tied = scores[0] === scores[1],
    winner = clock === 0 && !tied ? (scores[0] > scores[1] ? 1 : 2) : undefined;
  return {
    clock,
    remainder: time - ticks,
    scores,
    suddenDeath: clock === 0 && tied,
    winner,
  };
}

/** Multiplayer SPINNY 0x4458d0: acceleration ±0.004°/update, reversal beyond ±2°. */
export function arenaSpinnyPose(seconds: number): {
  angle: number;
  speed: number;
} {
  let angle = 0,
    speed = 0,
    direction = 1;
  const count = Math.floor(Math.max(0, seconds) / 0.011 + 1e-7);
  for (let n = 0; n < count; n++) {
    angle = Math.fround(angle + speed);
    speed = Math.fround(speed + Math.fround(direction * Math.fround(0.004)));
    if (speed > 2) direction = -1;
    if (speed < -2) direction = 1;
  }
  return { angle: (angle * Math.PI) / 180, speed };
}

export interface ArenaLiftState {
  readonly height: number;
  readonly wait: number;
  readonly returning: boolean;
  readonly released: boolean;
}
/** 0x44b5e0: descend 8 raw units/update, pause near floor, release, return ×1.05. */
export function stepArenaLift(
  state: ArenaLiftState,
  home: number,
  floor: number,
): ArenaLiftState {
  if (state.returning)
    return {
      ...state,
      height: Math.min(home, state.height * Math.fround(1.05)),
    };
  const height = Math.max(floor + 2.25, state.height - 0.2);
  const wait = height <= floor + 2.25 ? state.wait - 1 : state.wait;
  return { height, wait, returning: wait <= 0, released: wait <= 0 };
}

/** Native 0x422440 applies the course's plain color and checker texture to shared arena models. */
export function themeArenaModel(
  model: ParsedMeshWorld,
  course: ParsedMeshWorld,
): ParsedMeshWorld {
  const plain = course.batches.find(
    (b) =>
      b.material.textures.length === 0 &&
      Math.max(
        b.material.diffuse.r,
        b.material.diffuse.g,
        b.material.diffuse.b,
      ) -
        Math.min(
          b.material.diffuse.r,
          b.material.diffuse.g,
          b.material.diffuse.b,
        ) >
        0.1,
  )?.material;
  const checker = course.batches.find((b) =>
    b.material.textures.some((t) => /checker/i.test(t)),
  )?.material.textures[0];
  return {
    ...model,
    batches: model.batches.map((b) => ({
      ...b,
      material:
        b.material.textures.length === 0 && plain
          ? { ...b.material, diffuse: plain.diffuse, ambient: plain.ambient }
          : checker && b.material.textures.some((t) => /checker/i.test(t))
            ? { ...b.material, textures: [checker] }
            : b.material,
    })),
  };
}
