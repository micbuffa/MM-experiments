import { expect, it } from 'vitest';
import { neonMaterialEmission } from './hamsterballNeonMaterials';
import { deathSurfaceFixture } from './hamsterballTestFixtures';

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
