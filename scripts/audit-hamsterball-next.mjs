// Read-only local inventory for the Up Arena / Neon port. Requires Node >=24.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseMeshWorld } from '../src/remaster/hamsterball/parseMeshWorld.ts';

const root = new URL('../Hamsterball/', import.meta.url);
const countNames = (names) => {
  const counts = {};
  for (const name of names) counts[name] = (counts[name] ?? 0) + 1;
  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
  );
};
const inspect = (filename) => {
  const url = new URL(`Levels/${filename}.MESHWORLD`, root);
  const bytes = readFileSync(url);
  const world = parseMeshWorld(bytes);
  return {
    file: filename + '.MESHWORLD',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    bytes: statSync(url).size,
    vertices: world.positions.length / 3,
    triangles: world.batches.reduce(
      (sum, batch) => sum + batch.indices.length / 3,
      0,
    ),
    markerCounts: countNames(
      world.markers.map((marker) => marker.name.trim().replace(/\s*<.*$/, '')),
    ),
    eventGroups: countNames(
      world.batches
        .filter((batch) => batch.name.startsWith('E:'))
        .map((batch) => batch.name),
    ),
    safeSpots: world.safeSpots.length,
    opponents: world.badBalls.length,
    hasGoal: world.goalBounds !== null,
  };
};
const files = [
  'Arena-Up',
  'LevelUp-Lifter',
  'LevelDark',
  'LevelDark-DFloor1',
  'LevelDark-DFloor2',
  'LevelDark-DFloor3',
  'LevelDark-DFloor4',
  'LevelDark-Trode',
  'LevelDark-FlickRing',
  'LevelDark-NeonPlatform',
];
try {
  process.stdout.write(
    JSON.stringify(
      {
        source: fileURLToPath(root),
        implementationStatus: 'inventory only; no gameplay claim',
        files: files.map(inspect),
      },
      null,
      2,
    ) + '\n',
  );
} catch (error) {
  process.stderr.write(
    `Local Hamsterball inventory failed: ${error.message}\n`,
  );
  process.exitCode = 1;
}
