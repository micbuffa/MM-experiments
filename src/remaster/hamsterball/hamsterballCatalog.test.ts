import { describe, expect, it } from 'vitest';
import {
  HAMSTERBALL_COURSES,
  getHamsterballCourseNumber,
  getHamsterballCourse,
  getNextHamsterballCourse,
  computeDrawbridgeAngle,
} from './hamsterballCatalog';

describe('ChaChaBall campaign catalog', () => {
  it('chains available courses in catalog order and ends after the final course', () => {
    expect(HAMSTERBALL_COURSES.map((course) => course.index)).toEqual([
      1, 4, 2, 3,
    ]);
    expect(getNextHamsterballCourse(1)).toBe(getHamsterballCourse(4));
    expect(getNextHamsterballCourse(4)).toBe(getHamsterballCourse(2));
    expect([1, 4, 2, 3].map(getHamsterballCourseNumber)).toEqual([1, 2, 3, 4]);
    expect(getHamsterballCourseNumber(99)).toBe(99);
    expect(getHamsterballCourse(4)).toMatchObject({
      name: 'Cascade Race',
      timerSeconds: 50,
      meshWorldFile: 'LevelCascade.MESHWORLD',
    });
    expect(getNextHamsterballCourse(2)).toBe(getHamsterballCourse(3));
    expect(getNextHamsterballCourse(3)).toBeUndefined();
    expect(getNextHamsterballCourse(0)).toBeUndefined();
    expect(getNextHamsterballCourse(99)).toBeUndefined();
    expect(getHamsterballCourse(99)).toBeUndefined();
  });
  it('uses the native bridge initial and repeat phases', () => {
    for (const [tick, degrees] of [
      [0, 45],
      [50, 45],
      [51, 42],
      [65, 0],
      [190, 0],
      [191, 0.5],
      [280, 45],
      [355, 45],
      [356, 42],
      [370, 0],
      [495, 0],
      [496, 0.5],
    ])
      expect(computeDrawbridgeAngle(tick! * 0.011)).toBeCloseTo(
        (-degrees! * Math.PI) / 180,
      );
    expect(computeDrawbridgeAngle(-1)).toBeCloseTo(-Math.PI / 4);
  });
});
