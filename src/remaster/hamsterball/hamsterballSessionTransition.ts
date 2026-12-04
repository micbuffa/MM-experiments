import {
  getHamsterballCourseNumber,
  getNextHamsterballCourse,
} from './hamsterballCatalog';
import { hamsterballTimeCarry } from './hamsterballTimer';

/** Carry race scores/time into the next course; the last course and arenas have no next race. */
export function nextHamsterballSession(
  current: number,
  players: readonly {
    readonly score: number;
    readonly remainingTime: number;
  }[],
):
  | {
      index: number;
      scores: readonly [number, number];
      times: readonly [number, number];
    }
  | undefined {
  const next = getNextHamsterballCourse(current);
  if (!next) return undefined;
  return {
    index: next.index,
    scores: [players[0]?.score ?? 0, players[1]?.score ?? 0],
    times: [
      hamsterballTimeCarry(
        getHamsterballCourseNumber(next.index),
        players[0]?.remainingTime ?? 0,
      ),
      hamsterballTimeCarry(
        getHamsterballCourseNumber(next.index),
        players[1]?.remainingTime ?? 0,
      ),
    ],
  };
}
