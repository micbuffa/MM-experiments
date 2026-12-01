import type { Vec3 } from '../levels/remasterLevel';
import type { MeshWorldMarker } from './parseMeshWorld';
import type { HamsterballDifficulty } from './hamsterballProgress';
import { hamsterballScoreMultiplier } from './hamsterballProgress';
import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';
export type TowerTrigger =
  | { readonly kind: 'safe'; readonly group: string }
  | { readonly kind: 'score'; readonly points: number; readonly once: boolean }
  | { readonly kind: 'trajectory'; readonly velocity: Vec3 }
  | { readonly kind: 'jump' };
/** Native SAFESWITCH stores the parenthesized suffix; empty restores unrestricted candidates. */
export function hamsterballSafeGroup(name: string): string {
  return /\([^)]*\)/.exec(name)?.[0].toUpperCase() ?? '';
}
export function collectHamsterballSafeGroups(
  markers: readonly MeshWorldMarker[],
): ReadonlyMap<string, readonly Vec3[]> {
  const groups = new Map<string, Vec3[]>();
  for (const marker of markers)
    if (/^SAFE(SPOT|POS)/i.test(marker.name.trim())) {
      const group = hamsterballSafeGroup(marker.name);
      if (!group) continue;
      const points = groups.get(group) ?? [];
      points.push(marker.position);
      groups.set(group, points);
    }
  return groups;
}
/** Native0x412f79/0x4131e6/0x4133a9; only tags present in the original group name are interpreted. */
export function parseTowerTrigger(name: string): TowerTrigger | undefined {
  const upper = name.trim().toUpperCase();
  if (upper.startsWith('E:SAFESWITCH'))
    return { kind: 'safe', group: hamsterballSafeGroup(name) };
  if (upper === 'E:JUMP') return { kind: 'jump' };
  if (upper.startsWith('E:ACTION')) {
    const text = /<SCORE>(-?\d+)<\/SCORE>/i.exec(name)?.[1];
    if (text === undefined) return undefined;
    const points = Number(text);
    if (!Number.isSafeInteger(points)) return undefined;
    return {
      kind: 'score',
      points,
      once: /<ONCE>\s*(TRUE|YES)\s*<\/ONCE>/i.test(name),
    };
  }
  if (upper.startsWith('E:TRAJECTORY')) {
    const scale = 0.025 / HAMSTERBALL_TICK_SECONDS;
    const value = (axis: string) => {
      const text = new RegExp(`<${axis}>([^<]+)</${axis}>`, 'i').exec(
        name,
      )?.[1];
      const number = text === undefined ? 0 : Number(text);
      return Number.isFinite(number) ? Math.fround(number) * scale : NaN;
    };
    const velocity = { x: value('X'), y: value('Y'), z: value('Z') };
    return Object.values(velocity).every(Number.isFinite)
      ? { kind: 'trajectory', velocity }
      : undefined;
  }
  return undefined;
}
export function towerActionPoints(
  action: Extract<TowerTrigger, { kind: 'score' }>,
  difficulty: HamsterballDifficulty | undefined,
  alreadyConsumed: boolean,
): number {
  return action.once && alreadyConsumed
    ? 0
    : action.points * hamsterballScoreMultiplier(difficulty);
}
