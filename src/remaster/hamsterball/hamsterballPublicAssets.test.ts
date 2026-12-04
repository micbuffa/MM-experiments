import { expect, it } from 'vitest';
import {
  hamsterballPublicAssetBase,
  HAMSTERBALL_PUBLIC_LEVELS,
  HAMSTERBALL_PUBLIC_MESHES,
} from './hamsterballPublicAssets';
import {
  HAMSTERBALL_MENU_COURSES,
  HAMSTERBALL_ARENAS,
} from './hamsterballCatalog';
it('resolves contributor assets below the deployment subdirectory', () => {
  expect(hamsterballPublicAssetBase('./')).toBe('./chachaball/');
  expect(hamsterballPublicAssetBase('/MM-experiments/remaster/')).toBe(
    '/MM-experiments/remaster/chachaball/',
  );
  expect(hamsterballPublicAssetBase('/preview')).toBe('/preview/chachaball/');
});
it('includes every playable course and referenced prop without shipping the installation', () => {
  const files = new Set([
    ...HAMSTERBALL_PUBLIC_LEVELS.map((name) => name + '.MESHWORLD'),
    ...HAMSTERBALL_PUBLIC_MESHES.map((name) => name + '.MESH'),
  ]);
  for (const c of [...HAMSTERBALL_MENU_COURSES, ...HAMSTERBALL_ARENAS]) {
    expect(files.has(c.meshWorldFile)).toBe(true);
    for (const p of c.subMeshes ?? [])
      expect(files.has(p.meshWorldFile)).toBe(true);
  }
  expect(
    [...files, ...HAMSTERBALL_PUBLIC_MESHES].some((f) =>
      /\.exe|\.zip|\.mo3/i.test(f),
    ),
  ).toBe(false);
});
