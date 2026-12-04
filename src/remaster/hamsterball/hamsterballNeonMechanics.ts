/** Native timed floor0x44c2b0 and rendering predicate0x44c440. Counts are11ms updates. */
export interface NeonFloorState {
  phase: 0 | 1 | 2 | 3;
  remaining: number;
  blink: boolean;
  blinkTicks: number;
  removed: boolean;
}
export function initialNeonFloor(
  delay: number,
  dormant = false,
): NeonFloorState {
  if (!Number.isInteger(delay) || delay < 0 || delay > 99)
    throw new Error('Invalid Neon floor delay');
  return {
    phase: dormant ? 2 : 0,
    remaining: dormant ? 0 : delay,
    blink: false,
    blinkTicks: 0,
    removed: false,
  };
}
/** Return true when the native flicker sound starts; collision and drawing are distinct. */
export function stepNeonFloor(state: NeonFloorState): boolean {
  if (++state.blinkTicks >= 5) {
    state.blinkTicks = 0;
    state.blink = !state.blink;
  }
  if (--state.remaining > 0) return false;
  const before = state.phase;
  state.phase = ((before + 1) % 4) as NeonFloorState['phase'];
  state.remaining = 75;
  if (state.phase === 2) state.removed = true;
  else state.removed = false;
  return before === 0 || before === 2;
}
export function neonFloorVisible(state: NeonFloorState): boolean {
  return state.phase === 0 || (state.phase !== 2 && state.blink);
}
/** Last LIGHTSON removes DFLOOR4 from the update list without rewriting collision membership. */
export function makeNeonFloorDormant(state: NeonFloorState): void {
  state.phase = 2;
  state.remaining = 0;
}

export interface NeonPlatformState {
  active: boolean;
  down: boolean;
  remaining: number;
  heightSource: number;
}
export function initialNeonPlatform(): NeonPlatformState {
  return { active: false, down: false, remaining: 300, heightSource: 0 };
}
/** Native0x44bfe0 refuses retriggers while the platform is moving. */
export function activateNeonPlatform(state: NeonPlatformState): boolean {
  if (state.active) return false;
  state.active = state.down = true;
  state.remaining = 300;
  return true;
}
/** Native0x44bd93..0x44bf29. Return passenger displacement separately from the bottom snap. */
export function stepNeonPlatform(state: NeonPlatformState): number {
  if (!state.active) return 0;
  if (state.down) {
    state.heightSource = Math.fround(state.heightSource - 4);
    state.remaining -= 4;
    if (state.remaining <= 0) {
      state.heightSource = Math.fround(state.heightSource + 100);
      state.remaining += 100;
      state.down = false;
    }
    return -4;
  }
  state.heightSource = Math.fround(state.heightSource + 4);
  state.remaining += 4;
  if (state.remaining >= 300) state.active = false;
  return 0;
}

export interface NeonLightingState {
  enabled: [boolean, boolean];
  offCooldown: [number, number];
  onCooldown: [number, number];
  zoopCooldown: [number, number];
  offCount: number;
}
export function initialNeonLighting(): NeonLightingState {
  return {
    enabled: [true, true],
    offCooldown: [0, 0],
    onCooldown: [0, 0],
    zoopCooldown: [0, 0],
    offCount: 0,
  };
}
export function stepNeonLighting(state: NeonLightingState): void {
  for (let index = 0; index < 2; index++) {
    const i = index as 0 | 1;
    if (state.offCooldown[i] > 0) state.offCooldown[i]--;
    if (state.onCooldown[i] > 0) state.onCooldown[i]--;
    if (state.zoopCooldown[i] > 0) state.zoopCooldown[i]--;
  }
}
/** Native0x429990: independent100-update debounce, per-player lights and a shared reference count. */
export function contactNeonLighting(
  state: NeonLightingState,
  player: 0 | 1,
  kind: 'off' | 'on' | 'zoop',
): boolean {
  const cooldown =
    kind === 'off'
      ? state.offCooldown
      : kind === 'on'
        ? state.onCooldown
        : state.zoopCooldown;
  if (cooldown[player] > 0) return false;
  cooldown[player] = 100;
  if (kind === 'off') {
    state.enabled[player] = false;
    state.offCount++;
  }
  if (kind === 'on') {
    state.enabled[player] = true;
    state.offCount = Math.max(0, state.offCount - 1);
  }
  return true;
}

/** Native arena contact0x42a445: source velocity/update, horizontal gain5, bounds5..8. */
export function neonArenaBump(velocity: { x: number; y: number; z: number }) {
  const x = Math.fround(velocity.x * 5),
    z = Math.fround(velocity.z * 5);
  const speed = Math.hypot(x, z);
  const gain = speed === 0 ? 0 : Math.min(8, Math.max(5, speed)) / speed;
  return { x: Math.fround(x * gain), y: 0, z: Math.fround(z * gain) };
}
