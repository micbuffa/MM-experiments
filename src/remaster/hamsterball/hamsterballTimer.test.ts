import { expect, it } from 'vitest';
import { hamsterballCountdown, hamsterballTimeCarry } from './hamsterballTimer';
import {
  HAMSTERBALL_COURSES,
  HAMSTERBALL_DIZZY_ARENA,
} from './hamsterballCatalog';
import { withHamsterballDifficulty } from './hamsterballProgress';
it('matches the eight native race allocations in all three difficulties', () => {
  const courses = HAMSTERBALL_COURSES;
  expect(courses.map((c) => c.name)).toEqual([
    'Beginner Race',
    'Cascade Race',
    'Intermediate Race',
    'Dizzy Race',
    'Tower Race',
    'Up Race',
    'Neon Race',
    'Expert Race',
  ]);
  expect(
    courses.map((c) => withHamsterballDifficulty(c, 'pipsqueak').timerSeconds),
  ).toEqual([70, 60, 55, 50, 45, 40, 40, 40]);
  expect(
    courses.map((c) => withHamsterballDifficulty(c, 'normal').timerSeconds),
  ).toEqual([65, 55, 50, 45, 40, 35, 35, 35]);
  expect(
    courses.map((c) => withHamsterballDifficulty(c, 'frenzied').timerSeconds),
  ).toEqual([60, 50, 45, 40, 35, 30, 30, 30]);
  expect(
    withHamsterballDifficulty(HAMSTERBALL_DIZZY_ARENA, 'normal').timerSeconds,
  ).toBe(60);
});
it('removes one centisecond per logic update without floating drift or negative time', () => {
  expect(hamsterballCountdown(50, 100)).toBe(49);
  expect(hamsterballCountdown(50, 0)).toBe(50);
  expect(hamsterballCountdown(50, -1)).toBe(50);
  let time = 50;
  for (let i = 0; i < 100; i++) time = hamsterballCountdown(time, 1);
  expect(time).toBe(49);
  expect(hamsterballCountdown(0.01, 2)).toBe(0);
});
it('starts a new pool for the first two courses, then carries remaining time for each player', () => {
  expect(hamsterballTimeCarry(1, 32.12)).toBe(0);
  expect(hamsterballTimeCarry(2, 32.12)).toBe(0);
  expect(hamsterballTimeCarry(3, 32.12)).toBe(32.12);
  expect(hamsterballTimeCarry(4, 17.34)).toBe(17.34);
  expect(hamsterballTimeCarry(5, -2)).toBe(0);
});
