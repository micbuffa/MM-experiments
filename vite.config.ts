import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { localRomsPlugin } from './src/dev/localRoms.ts';

export default defineConfig({
  plugins: [localRomsPlugin()],
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/roms/**',
        '**/local-roms/**',
        `${fileURLToPath(new URL('./Hamsterball', import.meta.url))}/**`,
      ],
    },
  },
  build: {
    rolldownOptions: {
      input: {
        main: 'index.html',
        scene: 'scene.html',
        terrain: 'terrain.html',
        remaster: 'remaster.html',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: [
        'src/game/**/*.ts',
        'src/remaster/engine/**/*.ts',
        'src/remaster/levels/**/*.ts',
        'src/remaster/level2/**/*.ts',
        'src/remaster/level3/**/*.ts',
        'src/remaster/level4/**/*.ts',
        'src/remaster/level5/**/*.ts',
        'src/remaster/level6/**/*.ts',
        'src/remaster/hamsterball/parseMeshWorld.ts',
        'src/remaster/hamsterball/parseNativeMesh.ts',
        'src/remaster/hamsterball/hamsterballCatalog.ts',
        'src/remaster/hamsterball/hamsterballPublicAssets.ts',
        'src/remaster/hamsterball/hamsterballProgress.ts',
        'src/remaster/hamsterball/hamsterballBridge.ts',
        'src/remaster/hamsterball/hamsterballWallOpenings.ts',
        'src/remaster/hamsterball/hamsterballArena.ts',
        'src/remaster/hamsterball/hamsterballMechanics.ts',
        'src/remaster/hamsterball/hamsterballCamera.ts',
        'src/remaster/hamsterball/hamsterballFall.ts',
        'src/remaster/hamsterball/hamsterballLevel3.ts',
        'src/remaster/hamsterball/hamsterballCatalog.ts',
        'src/remaster/hamsterball/hamsterballProgress.ts',
        'src/remaster/hamsterball/hamsterballBridge.ts',
        'src/remaster/hamsterball/hamsterballArena.ts',
        'src/remaster/hamsterball/createHamsterballMusic.ts',
        'src/remaster/hamsterball/createHamsterballSimulation.ts',
        'src/diagnostics/**/*.ts',
        'src/rendering/videoLayout.ts',
        'src/emulation/romArchive.ts',
        'src/emulation/config.ts',
        'src/emulation/localRoms.ts',
        'src/dev/**/*.ts',
        'src/input/**/*.ts',
        'src/emulation/coreInputPatch.ts',
        'src/emulation/coreVideoPatch.ts',
      ],
      exclude: ['src/**/*.test.ts'],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
