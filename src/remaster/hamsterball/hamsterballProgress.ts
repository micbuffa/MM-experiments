import type { ParsedMeshWorld } from './parseMeshWorld';
import type { HamsterballCourseMeta } from './hamsterballCatalog';
export type HamsterballDifficulty = 'pipsqueak' | 'normal' | 'frenzied';
export interface HamsterballProgress {
  readonly difficulty: HamsterballDifficulty;
  readonly dizzyArenaUnlocked: boolean;
  readonly towerArenaUnlocked?: boolean;
  readonly upArenaUnlocked?: boolean;
  readonly neonArenaUnlocked?: boolean;
  readonly expertArenaUnlocked?: boolean;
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
      ...('expertArenaUnlocked' in data && data.expertArenaUnlocked === true
        ? { expertArenaUnlocked: true }
        : {}),
      ...('neonArenaUnlocked' in data && data.neonArenaUnlocked === true
        ? { neonArenaUnlocked: true }
        : {}),
      ...('upArenaUnlocked' in data && data.upArenaUnlocked === true
        ? { upArenaUnlocked: true }
        : {}),
      ...('towerArenaUnlocked' in data && data.towerArenaUnlocked === true
        ? { towerArenaUnlocked: true }
        : {}),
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
/** Native0x42d4c5: XML TIME +10/+5/+0s. Menu describes offsets relative to Normal. */
export function withHamsterballDifficulty(
  course: HamsterballCourseMeta,
  difficulty: HamsterballDifficulty,
): HamsterballCourseMeta {
  return {
    ...course,
    difficulty,
    timerSeconds:
      course.timerSeconds +
      (course.kind === 'arena'
        ? 0
        : difficulty === 'pipsqueak'
          ? 10
          : difficulty === 'normal'
            ? 5
            : 0),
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
      (m) =>
        !/^(GLUEBIE|TIPPER|BADBALL|MOUSETRAP|SECRET|MACE|BONK|FAN|SAWBLADE)/i.test(
          m.name,
        ),
    ),
  };
}

/** Original secrets persist distinct per-course arena flags (0x428c70). */
export function hamsterballSecretIsUnlocked(
  progress: HamsterballProgress,
  index: number,
): boolean {
  return index === 3
    ? progress.dizzyArenaUnlocked
    : index === 5
      ? progress.towerArenaUnlocked === true
      : index === 6
        ? progress.upArenaUnlocked === true
        : index === 7
          ? progress.neonArenaUnlocked === true
          : index === 8
            ? progress.expertArenaUnlocked === true
            : false;
}
export function unlockHamsterballSecret(
  progress: HamsterballProgress,
  index: number,
): HamsterballProgress {
  if (hamsterballSecretIsUnlocked(progress, index)) return progress;
  return index === 3
    ? { ...progress, dizzyArenaUnlocked: true }
    : index === 5
      ? { ...progress, towerArenaUnlocked: true }
      : index === 6
        ? { ...progress, upArenaUnlocked: true }
        : index === 7
          ? { ...progress, neonArenaUnlocked: true }
          : index === 8
            ? { ...progress, expertArenaUnlocked: true }
            : progress;
}

/** Each arena requires the secret from its own race; unknown arenas stay locked. */
export function hamsterballArenaIsUnlocked(
  progress: HamsterballProgress,
  course: HamsterballCourseMeta,
): boolean {
  return (
    course.kind === 'arena' &&
    course.unlockCourseIndex !== undefined &&
    hamsterballSecretIsUnlocked(progress, course.unlockCourseIndex)
  );
}
