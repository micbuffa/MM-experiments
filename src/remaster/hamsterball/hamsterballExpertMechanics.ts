import type { Vec3 } from '../levels/remasterLevel';

/** Source0x4404c0: the fan's speed/depth advance once per11ms update. */
export function initialExpertFan(stopped: boolean, angle: number) {
  return { stopped, sleeping: stopped, speed: 0.5, depth: 500, angle };
}
export type ExpertFanState = ReturnType<typeof initialExpertFan>;
export function stepExpertFan(state: ExpertFanState, slow: boolean): void {
  if (state.sleeping) return;
  if (state.stopped) {
    state.speed = Math.fround(state.speed - Math.fround(0.08));
    if (state.speed <= 3) {
      if (state.speed <= 0) state.speed = 0;
      state.depth = Math.fround(state.depth + 10);
      if (state.depth >= 500) {
        state.depth = 500;
        state.sleeping = true;
      }
    }
  } else {
    state.depth = Math.fround(state.depth * Math.fround(0.9));
    if (state.depth <= 1) state.depth = 0;
    state.speed = Math.fround(state.speed + Math.fround(0.2));
    if (state.speed > 61) state.speed = 31;
    if (slow && state.speed > 8) state.speed = 8;
  }
  state.angle = Math.fround(state.angle - state.speed);
}
/** Native0x464e70: strict interior of the fan triangle in local source coordinates. */
export function expertFanContains(
  x: number,
  z: number,
  frenzied: boolean,
): boolean {
  const front = frenzied ? 100 : 420;
  return (
    x > -550 && x < front && Math.abs(z) * (front + 550) < 750 * (front - x)
  );
}
/** Native0x44098c: distance to fan's axis, not distance to its body. Source displacement/update, consumed at0x4065e7 without changing velocity. */
export function expertFanForce(
  distance: number,
  slow: boolean,
  superFan: boolean,
  speed: number,
  frenzied: boolean,
): number {
  if (distance > 200) return 0;
  let force = Math.fround((1 - (Math.max(60, distance) - 60) / 140) * 3.25);
  if (slow) force = Math.fround(force * 0.75);
  if (superFan) force = Math.fround(force * Math.fround(1.9));
  if (frenzied)
    force = Math.fround((Math.fround(force * 2.75) * Math.min(31, speed)) / 31);
  return force;
}

/** Bridge0x441200/0x441040: permanent removal after50updates, accelerating fall and signed roll. */
export function initialExpertBridge() {
  return {
    triggered: false,
    wait: 100,
    fallSpeed: 0,
    height: 0,
    degrees: 0,
    alive: true,
  };
}
export type ExpertBridgeState = ReturnType<typeof initialExpertBridge>;
export function triggerExpertBridge(
  state: ExpertBridgeState,
  sign: number,
): void {
  state.triggered = true;
  state.wait = 50;
  state.fallSpeed = 1;
  state.degrees = -10 * sign;
  state.height -= 6;
}
export function stepExpertBridge(
  state: ExpertBridgeState,
  sign: number,
): boolean {
  if (!state.alive || !state.triggered) return false;
  if (--state.wait > 0) return false;
  const sound = state.wait === 0;
  state.wait = 0;
  state.fallSpeed = Math.min(50, Math.fround(state.fallSpeed * 1.08));
  state.height = Math.fround(state.height - state.fallSpeed);
  state.degrees = Math.fround(state.degrees - sign * 0.25);
  if (state.height < -20000) state.alive = false;
  return sound;
}

/** Saw0x4415c0: one-shot departure, two perpendicular paths and break-marker crossing. */
export function initialExpertSaw(angle: number) {
  return {
    alerted: false,
    active: false,
    crossed: false,
    speed: 0,
    travel: 0,
    bladeSpeed: 0,
    depth: 500,
    angle,
    alive: true,
  };
}
export type ExpertSawState = ReturnType<typeof initialExpertSaw>;
export function stepExpertSaw(
  state: ExpertSawState,
  breakDistance: number,
): boolean {
  if (!state.alive) return false;
  if (state.alerted) {
    state.depth = Math.fround(state.depth * Math.fround(0.95));
    if (state.depth <= 1) state.depth = 0;
    state.bladeSpeed = Math.min(
      25,
      Math.fround(state.bladeSpeed + Math.fround(0.1)),
    );
  }
  state.angle = Math.fround(state.angle - state.bladeSpeed);
  if (!state.active) return false;
  state.travel = Math.fround(state.travel + state.speed);
  state.speed = Math.fround(state.speed + 0.3);
  if (state.travel > 5000) {
    state.alive = false;
    return false;
  }
  if (state.crossed || state.travel < breakDistance) return false;
  state.crossed = true;
  return true;
}

export type ExpertTrigger =
  | 'callHammer'
  | 'chaseHammer'
  | 'judges'
  | 'bell'
  | 'alertSaw1'
  | 'alertSaw2'
  | 'activateSaw1'
  | 'activateSaw2'
  | { score: number };
export function parseExpertTrigger(name: string): ExpertTrigger | undefined {
  const n = name.trim().toUpperCase();
  const exact: Record<string, ExpertTrigger> = {
    'E:CALLHAMMER': 'callHammer',
    'E:HAMMERCHASE': 'chaseHammer',
    'E:ALERTJUDGES': 'judges',
    'E:BELL': 'bell',
    'E:ALERTSAW1': 'alertSaw1',
    'E:ALERTSAW2': 'alertSaw2',
    'E:ACTIVATESAW1': 'activateSaw1',
    'E:ACTIVATESAW2': 'activateSaw2',
  };
  if (exact[n]) return exact[n];
  const score = /^E:SCORE(\d+)$/.exec(n);
  return score ? { score: Number(score[1]) } : undefined;
}

export interface ExpertPose {
  readonly position: Vec3;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly visible: boolean;
}

export function initialExpertHammer(home: Vec3) {
  return {
    called: false,
    chasing: false,
    phase: 0 as 0 | 1 | 2,
    position: { ...home },
    look: { x: home.x + 10, y: home.y, z: home.z - 10 },
    target: { ...home },
    destination: { ...home },
    angle: 0,
    wait: 0,
    depth: 1000,
  };
}
export type ExpertHammerState = ReturnType<typeof initialExpertHammer>;
export function startExpertHammer(state: ExpertHammerState): void {
  if (state.chasing) return;
  state.chasing = true;
  state.phase = 1;
  state.angle = 0.5;
  state.target = { ...state.look };
  state.destination = { ...state.position };
}
/** Native0x43f090: rise, accelerating swing,25-update dwell,10-degree return. */
export function stepExpertHammer(state: ExpertHammerState): boolean {
  if (state.called) {
    if (!state.chasing) state.depth = Math.max(150, state.depth);
    state.depth = Math.trunc(Math.fround(state.depth * Math.fround(0.9)));
  }
  if (!state.chasing) return false;
  if (state.phase === 1) {
    state.angle = Math.fround(state.angle * Math.fround(1.15));
    for (const axis of ['x', 'y', 'z'] as const)
      state.look[axis] = Math.fround(
        state.look[axis] + (state.target[axis] - state.look[axis]) / 3,
      );
    for (const axis of ['x', 'z'] as const)
      state.position[axis] = Math.fround(
        state.position[axis] +
          (state.destination[axis] - state.position[axis]) / 5,
      );
    if (state.angle < 90) return false;
    state.angle = 90;
    state.phase = 2;
    state.wait = 25;
    return true;
  }
  if (state.phase === 2) {
    if (--state.wait <= 0) state.phase = 0;
    return false;
  }
  state.angle = Math.fround(state.angle - 10);
  return false;
}

export function initialExpertArenaFans() {
  return { remaining: 1000 };
}
export type ExpertArenaFanState = ReturnType<typeof initialExpertArenaFans>;
/** Native0x425ee0: choose one at500, stop all at0, reset1000..1499; opening is suspended. */
export function stepExpertArenaFans(
  state: ExpertArenaFanState,
  count: number,
  random: () => number,
  running: boolean,
): { activate: number | undefined; stopAll: boolean } {
  if (!running) return { activate: undefined, stopAll: false };
  state.remaining--;
  if (state.remaining === 500 && count > 0)
    return { activate: Math.floor(random() * count), stopAll: false };
  if (state.remaining > 0) return { activate: undefined, stopAll: false };
  state.remaining = 1000 + (Math.floor(random() * 512) % 500);
  return { activate: undefined, stopAll: true };
}
