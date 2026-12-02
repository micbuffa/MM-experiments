import { expect, it } from 'vitest';
import {
  awardHamsterballTimeBonus,
  initialHamsterballTimeBonus,
  stepHamsterballTimeBonus,
} from './hamsterballTimeButton';
it('matches the native label oracle:100 updates delay, then100 credits of5 centiseconds', () => {
  const bonus = initialHamsterballTimeBonus();
  awardHamsterballTimeBonus(bonus);
  let time = stepHamsterballTimeBonus(30, bonus, 100, true);
  expect(time).toBe(30);
  expect(bonus.pending).toBe(500);
  time = stepHamsterballTimeBonus(time, bonus, 1, true);
  expect(time).toBe(30.05);
  expect(bonus.pending).toBe(495);
  time = stepHamsterballTimeBonus(time, bonus, 99, true);
  expect(time).toBe(35);
  expect(bonus.pending).toBe(0);
  expect(bonus.notice).toBe(100);
  time = stepHamsterballTimeBonus(time, bonus, 100, true);
  expect(time).toBe(35);
  expect(bonus.notice).toBe(0);
});
it('keeps countdown running and retains the signed clock while bonus time is pending', () => {
  const bonus = initialHamsterballTimeBonus();
  awardHamsterballTimeBonus(bonus);
  let time = stepHamsterballTimeBonus(0.1, bonus, 100, false);
  expect(time).toBe(-0.9);
  time = stepHamsterballTimeBonus(time, bonus, 100, false);
  expect(time).toBe(3.1);
  expect(bonus.pending).toBe(0);
  expect(stepHamsterballTimeBonus(time, bonus, 500, false)).toBe(0);
});
it('credits partial pools exactly, and does not change anything without native updates', () => {
  const bonus = { pending: 3, delay: 0, notice: 1 };
  expect(stepHamsterballTimeBonus(1, bonus, 0, false)).toBe(1);
  expect(bonus.pending).toBe(3);
  expect(stepHamsterballTimeBonus(1, bonus, 1, false)).toBe(1.02);
  expect(bonus).toEqual({ pending: 0, delay: 0, notice: 0 });
});
