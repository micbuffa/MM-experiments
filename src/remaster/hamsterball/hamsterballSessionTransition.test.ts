import { expect, it } from 'vitest';
import { nextHamsterballSession } from './hamsterballSessionTransition';
it('continues Up Race into Neon with campaign carry and keeps arenas independent', () => {
  expect(
    nextHamsterballSession(6, [
      { score: 300, remainingTime: 12.5 },
      { score: 100, remainingTime: 7.25 },
    ]),
  ).toEqual({ index: 7, scores: [300, 100], times: [12.5, 7.25] });
  expect(
    nextHamsterballSession(103, [
      { score: 3, remainingTime: 0 },
      { score: 1, remainingTime: 0 },
    ]),
  ).toBeUndefined();
  expect(
    nextHamsterballSession(8, [{ score: 1500, remainingTime: 25 }]),
  ).toBeUndefined();
});
it('preserves the existing race score and native campaign time-carry rules', () => {
  expect(
    nextHamsterballSession(5, [{ score: 1500, remainingTime: 12.5 }]),
  ).toEqual({ index: 6, scores: [1500, 0], times: [12.5, 0] });
  expect(
    nextHamsterballSession(1, [{ score: 100, remainingTime: 20 }]),
  ).toEqual({ index: 4, scores: [100, 0], times: [0, 0] });
  expect(nextHamsterballSession(-1, [])).toBeUndefined();
});

it('continues Neon into Expert with each player score and remaining time, ending after Expert', () => {
  expect(
    nextHamsterballSession(7, [
      { score: 15, remainingTime: 30 },
      { score: 23, remainingTime: 19 },
    ]),
  ).toEqual({ index: 8, scores: [15, 23], times: [30, 19] });
  expect(nextHamsterballSession(104, [])).toBeUndefined();
});
