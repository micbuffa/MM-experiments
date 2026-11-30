import type { ParsedMeshWorld } from './parseMeshWorld';
import type { HamsterballCourseMeta } from './hamsterballCatalog';
export type HamsterballDifficulty = 'pipsqueak' | 'normal' | 'frenzied';
export interface HamsterballProgress {
  readonly difficulty: HamsterballDifficulty;
  readonly dizzyArenaUnlocked: boolean;
}
export interface HamsterballStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export const HAMSTERBALL_PROGRESS_KEY = 'chachaball.progress.v1';
export function loadHamsterballProgress(
  storage?: HamsterballStorage,
): HamsterballProgress {
  const fallback: HamsterballProgress = {
    difficulty: 'normal',
    dizzyArenaUnlocked: false,
  };
  try {
    const data: unknown = JSON.parse(
      storage?.getItem(HAMSTERBALL_PROGRESS_KEY) ?? 'null',
    );
    if (
      !data ||
      typeof data !== 'object' ||
      !('version' in data) ||
      data.version !== 1
    )
      return fallback;
    const difficulty =
      'difficulty' in data &&
      ['pipsqueak', 'normal', 'frenzied'].includes(String(data.difficulty))
        ? (data.difficulty as HamsterballDifficulty)
        : 'normal';
    return {
      difficulty,
      dizzyArenaUnlocked:
        'dizzyArenaUnlocked' in data && data.dizzyArenaUnlocked === true,
    };
  } catch {
    return fallback;
  }
}
export function saveHamsterballProgress(
  storage: HamsterballStorage | undefined,
  progress: HamsterballProgress,
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(
      HAMSTERBALL_PROGRESS_KEY,
      JSON.stringify({ version: 1, ...progress }),
    );
    return true;
  } catch {
    return false;
  }
}
/** Original menu 0x50a220/0x50a388: +5s/half score, normal, -5s/double score. */
export function withHamsterballDifficulty(
  course: HamsterballCourseMeta,
  difficulty: HamsterballDifficulty,
): HamsterballCourseMeta {
  return {
    ...course,
    difficulty,
    timerSeconds:
      course.timerSeconds +
      (difficulty === 'pipsqueak' ? 5 : difficulty === 'frenzied' ? -5 : 0),
  };
}
export function hamsterballScoreMultiplier(
  difficulty: HamsterballDifficulty | undefined,
): number {
  return difficulty === 'pipsqueak' ? 0.5 : difficulty === 'frenzied' ? 2 : 1;
}
/** Native 0x4120cf/0x416d18/0x416eb8: Pipsqueak omits opponents, traps, tippers and secrets. */
export function worldForHamsterballDifficulty(
  world: ParsedMeshWorld,
  difficulty: HamsterballDifficulty,
): ParsedMeshWorld {
  if (difficulty !== 'pipsqueak') return world;
  return {
    ...world,
    badBalls: [],
    mousetraps: [],
    mousetrapRotations: [],
    markers: world.markers.filter(
      (m) => !/^(GLUEBIE|TIPPER|BADBALL|MOUSETRAP|SECRET)/i.test(m.name),
    ),
  };
}
