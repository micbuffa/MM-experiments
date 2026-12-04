import { expect, it } from 'vitest';
import {
  isNeonOverlay,
  neonMaterialEmission,
} from './hamsterballNeonMaterials';
import { deathSurfaceFixture } from './hamsterballTestFixtures';

it.each(['T:FLOORLIGHTS', 'T:TUBETOP', 'T:NEONSTRIP', ' t:neon13 '])(
  'uses the overlay pass for untextured %s',
  (name) => expect(isNeonOverlay({ name, kind: 'decal' })).toBe(true),
);
it.each([
  { name: 'NeonToob(NOCOLLIDE)', kind: 'decal' },
  { name: 'N:NEONPLATFORM', kind: 'solid' },
  { name: 'E:LIGHTSOFF', kind: 'trigger' },
  { name: 'T:FLOORLIGHTS', kind: 'solid' },
] as const)('keeps $name out of the overlay pass', (batch) => {
  expect(isNeonOverlay(batch)).toBe(false);
});

it.each(['T:STARTSPOT', 'T:WARNING(NOCOLLIDE)', ' t:warning<test> '])(
  'matches the Gold footage for %s without changing source strength, alpha or material',
  (name) => {
    const base = deathSurfaceFixture('decal', name).batches[0]!;
    const emission = Object.freeze({ r: 0.992, g: 0.992, b: 0.992, a: 0.75 });
    const batch = {
      ...base,
      material: { ...base.material, emissive: emission },
    };
    expect(neonMaterialEmission(batch)).toEqual({
      r: 0.992,
      g: 0.992,
      b: 0,
      a: 0.75,
    });
    expect(batch.material.emissive).toBe(emission);
    expect(emission.b).toBe(0.992);
  },
);

it.each([
  ['solid', 'T:STARTSPOT'],
  ['decal', 'T:STARTSPOTLIGHT'],
  ['decal', 'T:WARNING_EXTRA'],
  ['decal', 'T:NEONARROW(NOCOLLIDE)05'],
  ['decal', 'T:GoalOverlay(NOCOLLIDE)'],
  ['decal', 'T:LIGHT'],
] as const)('preserves %s %s emission', (kind, name) => {
  const batch = deathSurfaceFixture(kind, name).batches[0]!;
  expect(neonMaterialEmission(batch)).toBe(batch.material.emissive);
});
