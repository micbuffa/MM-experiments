import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import {
  HAMSTERBALL_PUBLIC_LEVELS,
  HAMSTERBALL_PUBLIC_MESHES,
  HAMSTERBALL_SOUND_FILES,
} from '../src/remaster/hamsterball/hamsterballPublicAssets.ts';

/** Explicit contributor release, authorized by Michel on December 1, 2026. */
export function packageChaChaBall(root, output) {
  const source = resolve(root, 'Hamsterball');
  const files = [
    ...HAMSTERBALL_PUBLIC_LEVELS.map((name) => `Levels/${name}.MESHWORLD`),
    ...HAMSTERBALL_PUBLIC_MESHES.map((name) => `Meshes/${name}.MESH`),
    ...HAMSTERBALL_SOUND_FILES.map((name) => `Sounds/${name}.ogg`),
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((level) => [
      `Music/level${level}.wav`,
      `Music/level${level}.json`,
    ]),
  ];
  // Texture names are carried by the native models; retain the image library
  // so every difficulty/arena material can resolve without runtime fallbacks.
  const textures = resolve(source, 'Textures');
  if (!existsSync(textures))
    throw new Error('Missing local Hamsterball/Textures');
  files.push(
    ...readdirSync(textures)
      .filter((name) => /^[A-Za-z0-9_.+ -]+\.(png|jpg|bmp)$/i.test(name))
      .map((name) => `Textures/${name}`),
  );
  const textureNames = new Map(
    readdirSync(textures).map((name) => [name.toLowerCase(), name]),
  );
  // Preserve the spelling embedded in the models: Pages is case-sensitive,
  // unlike the developer's default macOS filesystem.
  const aliases = new Map();
  for (const file of files.filter((name) => /\.(MESH|MESHWORLD)$/.test(name))) {
    const names =
      readFileSync(resolve(source, file))
        .toString('latin1')
        .match(/[A-Za-z0-9_.+ -]+\.(?:png|jpg|bmp)/gi) ?? [];
    for (const name of names) {
      const canonical = textureNames.get(name.toLowerCase());
      if (canonical && canonical !== name)
        aliases.set(`Textures/${name}`, `Textures/${canonical}`);
    }
  }
  for (const name of aliases.keys())
    if (!files.includes(name)) files.push(name);
  for (const file of files)
    if (!existsSync(resolve(source, aliases.get(file) ?? file)))
      throw new Error(`Missing ChaChaBall release asset: ${file}`);
  let bytes = 0;
  for (const file of files) {
    const destination = resolve(output, 'chachaball', file);
    mkdirSync(resolve(destination, '..'), { recursive: true });
    copyFileSync(resolve(source, aliases.get(file) ?? file), destination);
    bytes += statSync(destination).size;
  }
  writeFileSync(
    resolve(output, 'chachaball/manifest.json'),
    JSON.stringify({
      courses: [
        'Beginner',
        'Cascade',
        'Intermediate',
        'Dizzy',
        'Tower',
        'Up',
        'Neon',
        'Expert',
      ],
      previews: [],
      arena: 'Dizzy Arena',
      arenas: [
        'Dizzy Arena',
        'Tower Arena',
        'Up Arena',
        'Neon Arena',
        'Expert Arena',
      ],
      files: files.length,
      assets: files,
      bytes,
    }) + '\n',
  );
  process.stdout.write(
    `ChaChaBall contributor assets: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB\n`,
  );
}
