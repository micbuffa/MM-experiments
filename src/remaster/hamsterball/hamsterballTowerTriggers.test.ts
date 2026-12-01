import { expect, it } from 'vitest';
import {
  hamsterballSafeGroup,
  collectHamsterballSafeGroups,
  parseTowerTrigger,
  towerActionPoints,
} from './hamsterballTowerTriggers';
it('preserves independent native safe groups and supports unrestricted switches', () => {
  expect(hamsterballSafeGroup('SAFESPOT(A)\t')).toBe('(A)');
  expect(hamsterballSafeGroup('E:SAFESWITCH')).toBe('');
  const markers = [
    'SAFESPOT(A)',
    'SAFESPOT(A)\t',
    'SAFEPOS(B)',
    'SAFESPOT',
    'START(A)',
  ].map((name, x) => ({
    name,
    position: { x, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    materials: [],
  }));
  const groups = collectHamsterballSafeGroups(markers);
  expect(groups.get('(A)')?.map((p) => p.x)).toEqual([0, 1]);
  expect(groups.get('(B)')?.map((p) => p.x)).toEqual([2]);
  expect(groups.size).toBe(2);
  expect(parseTowerTrigger('E:SAFESWITCH(B)')).toEqual({
    kind: 'safe',
    group: '(B)',
  });
  expect(parseTowerTrigger('E:SAFESWITCH')).toEqual({
    kind: 'safe',
    group: '',
  });
});
it('awards the original ONCE score once per player with the difficulty multiplier', () => {
  const action = parseTowerTrigger(
    'E:ACTION<ONCE>TRUE</ONCE><SCORE>5000</SCORE>',
  );
  if (action?.kind !== 'score') throw new Error('Expected score action');
  expect(towerActionPoints(action, 'pipsqueak', false)).toBe(2500);
  expect(towerActionPoints(action, 'normal', false)).toBe(5000);
  expect(towerActionPoints(action, 'frenzied', false)).toBe(10000);
  expect(towerActionPoints(action, undefined, true)).toBe(0);
  const repeat = { ...action, once: false };
  expect(towerActionPoints(repeat, undefined, true)).toBe(5000);
  expect(
    parseTowerTrigger('E:ACTION<ONCE>YES</ONCE><SCORE>-50</SCORE>'),
  ).toEqual({ kind: 'score', once: true, points: -50 });
  expect(parseTowerTrigger('E:ACTION')).toBeUndefined();
  expect(
    parseTowerTrigger('E:ACTION<SCORE>999999999999999999</SCORE>'),
  ).toBeUndefined();
});
it('replaces all trajectory components using native source units, defaults missing axes to zero and rejects invalid values', () => {
  const value = parseTowerTrigger('E:TRAJECTORY <X>5</X>');
  if (value?.kind !== 'trajectory') throw new Error('Expected trajectory');
  expect(value.velocity.x).toBeCloseTo((5 * 0.025) / 0.011);
  expect(value.velocity.y).toBe(0);
  expect(value.velocity.z).toBe(0);
  expect(parseTowerTrigger('E:TRAJECTORY<Y>2</Y><Z>-3</Z>')).toMatchObject({
    kind: 'trajectory',
    velocity: { x: 0 },
  });
  expect(parseTowerTrigger('E:TRAJECTORY<X>bad</X>')).toBeUndefined();
  expect(parseTowerTrigger('E:TRAJECTORY<X>Infinity</X>')).toBeUndefined();
  expect(parseTowerTrigger('N:BRIDGE')).toBeUndefined();
  expect(parseTowerTrigger('E:JUMP')).toEqual({ kind: 'jump' });
});
