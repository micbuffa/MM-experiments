import { speedCylinderHeading } from './hamsterball/hamsterballSpeedCylinder';
import { nextHamsterballSession } from './hamsterball/hamsterballSessionTransition';
import {
  HAMSTERBALL_ASSET_BASE,
  HAMSTERBALL_AVAILABLE,
} from './hamsterball/hamsterballAssetPaths';
import { themeArenaModel } from './hamsterball/hamsterballArena';
import {
  loadHamsterballProgress,
  hamsterballSecretIsUnlocked,
  hamsterballArenaIsUnlocked,
  unlockHamsterballSecret,
  saveHamsterballProgress,
  withHamsterballDifficulty,
  worldForHamsterballDifficulty,
} from './hamsterball/hamsterballProgress';
import { parseNativeMesh } from './hamsterball/parseNativeMesh';
import './remaster.css';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import {
  clampPracticeFov,
  nextPracticeCamera,
  practiceLens,
  type PracticeCameraPreset,
} from '../game/modern/practiceCameraSettings';
import {
  parsePracticeTerrain,
  type PracticeTerrain,
} from '../game/modern/practiceTerrain';
import {
  parseRollingActors,
  type RollingActors,
} from '../emulation/rollingActors';
import { decodeRollingActorsBinary } from '../emulation/rollingActorsBinary';
import { practiceDisplayTerrain } from '../rendering/createPracticeLandmarks';
import { intermediateDisplayTerrain } from '../rendering/intermediateLandmarks';
import { level3DisplayTerrain } from '../rendering/createLevel3Materials';
import { level4DisplayTerrain } from '../rendering/createLevel4Materials';
import { level5DisplayTerrain } from '../rendering/level5DisplayTerrain';
import { level6DisplayTerrain } from '../rendering/level6DisplayTerrain';
import { createRemasterAudio } from './audio/createRemasterAudio';
import { REMASTER_PHYSICS } from './engine/physicsConstants';
import {
  DEFAULT_REMASTER_CONTROLS,
  parseRemasterControlMode,
  readKeyboardScreenInput,
  resolveRemasterControls,
  type RemasterControlMode,
  type RemasterPlayerControls,
} from './engine/remasterControls';
import {
  createRemasterSimulation,
  type PlayerInput,
} from './engine/remasterSimulation';
import {
  HAMSTERBALL_MENU_COURSES,
  matchesHamsterballMarker,
  getHamsterballCourseNumber,
  getHamsterballCourse,
  getNextHamsterballCourse,
} from './hamsterball/hamsterballCatalog';
import { createHamsterballAudio } from './hamsterball/createHamsterballAudio';
import {
  createHamsterballPhysics,
  type HamsterballMovingProp,
  type HavokHamsterballBackend,
} from './hamsterball/createHamsterballPhysics';
import {
  createHamsterballCourseResources,
  releaseHamsterballCourseResources,
} from './hamsterball/hamsterballCourseResources';
import {
  createHamsterballScene,
  type HamsterballSceneView,
} from './hamsterball/createHamsterballScene';
import {
  createHamsterballSimulation,
  type RemasterSimulationLike,
} from './hamsterball/createHamsterballSimulation';
import {
  mergeSubMeshWorld,
  parseMeshWorld,
} from './hamsterball/parseMeshWorld';
import {
  createTouchTrackballState,
  resetTouchTrackball,
  sampleTouchTrackball,
  setTouchButtonBoost,
  touchPointerDown,
  touchPointerMove,
  touchPointerUp,
} from './engine/remasterTouch';
import {
  AUTO_ADVANCE_DELAY_SECONDS,
  computeAttractAiInput,
  createAttractCycle,
  getCourseShowcase,
  loadHighScores,
  recordHighScore,
  stepAttractCycle,
  switchAttractStage,
  type RemasterScreenMode,
} from './engine/remasterAttract';
import {
  practiceTerrainToRemasterLevel,
  sampleLayerHeight,
} from './levels/remasterLevel';
import {
  createHavokBackend,
  type HavokRemasterBackend,
} from './physics/createHavokBackend';
import { createAmigaDemo3DScene } from './rendering/createAmigaDemo3DScene';
import { createAttract3DScene } from './rendering/createAttract3DScene';
import { createRemasterScene } from './rendering/createRemasterScene';
import { createVictory3DScene } from './rendering/createVictory3DScene';

const CAMERA_LABELS: Record<PracticeCameraPreset, string> = {
  arcade: 'Arcade',
  follow: 'Follow',
  overhead: 'Overhead',
  chase: 'Chase',
  chaseHigh: 'Chase High',
};

type RemasterCourseIndex = 1 | 2 | 3 | 4 | 5 | 6;

async function loadCourseTerrain(
  courseIndex: RemasterCourseIndex,
): Promise<PracticeTerrain> {
  const filename =
    courseIndex === 6
      ? 'level6-terrain.json'
      : courseIndex === 5
        ? 'level5-terrain.json'
        : courseIndex === 4
          ? 'level4-terrain.json'
          : courseIndex === 3
            ? 'level3-terrain.json'
            : courseIndex === 2
              ? 'intermediate-terrain-pipes.json'
              : 'practice-complete-terrain.json';
  const candidates = [
    ...(import.meta.env.DEV ? [`/__local-roms/${filename}`] : []),
    `${import.meta.env.BASE_URL}beta-data/${filename}`,
  ];
  for (const url of candidates) {
    try {
      const response = await fetch(url);
      if (response.ok) return parsePracticeTerrain(await response.text());
    } catch {
      // Try next source.
    }
  }
  throw new Error(`Impossible de charger ${filename}.`);
}

async function loadCourseActors(): Promise<RollingActors | undefined> {
  const binUrl = `${import.meta.env.BASE_URL}beta-data/rolling-actors.bin`;
  try {
    const response = await fetch(binUrl);
    if (response.ok) {
      return decodeRollingActorsBinary(
        new Uint8Array(await response.arrayBuffer()),
      );
    }
  } catch {
    // Fall through to JSON candidates.
  }
  const jsonCandidates = [
    ...(import.meta.env.DEV ? ['/__local-roms/rolling-actors.json'] : []),
    `${import.meta.env.BASE_URL}beta-data/rolling-actors.json`,
  ];
  for (const url of jsonCandidates) {
    try {
      const response = await fetch(url);
      if (response.ok) return parseRollingActors(await response.text());
    } catch {
      // Try next source.
    }
  }
  return undefined;
}

async function bootRemaster() {
  const canvas = document.querySelector<HTMLCanvasElement>('#remaster-canvas')!;
  const scoreEl = document.querySelector<HTMLElement>('#hud-score')!;
  const p2HudBlock = document.querySelector<HTMLElement>('#hud-p2-block')!;
  const scoreP2El = document.querySelector<HTMLElement>('#hud-score-p2')!;
  const timerEl = document.querySelector<HTMLElement>('#hud-timer')!;
  const levelLabelEl = document.querySelector<HTMLElement>('#hud-level-label')!;
  const statusEl = document.querySelector<HTMLElement>('#hud-status')!;
  const bannerEl = document.querySelector<HTMLElement>('#remaster-banner')!;
  const bannerTitle = document.querySelector<HTMLElement>('#banner-title')!;
  const bannerSub = document.querySelector<HTMLElement>('#banner-sub')!;
  const levelSelect =
    document.querySelector<HTMLSelectElement>('#level-select')!;
  const btnCamera = document.querySelector<HTMLButtonElement>('#btn-camera')!;
  const btnPlayers = document.querySelector<HTMLButtonElement>('#btn-players')!;
  const p1ControlSelect =
    document.querySelector<HTMLSelectElement>('#p1-control')!;
  const p2ControlWrap =
    document.querySelector<HTMLElement>('#p2-control-wrap')!;
  const p2ControlSelect =
    document.querySelector<HTMLSelectElement>('#p2-control')!;
  const btnTimer = document.querySelector<HTMLButtonElement>('#btn-timer')!;
  const btnScanlines =
    document.querySelector<HTMLButtonElement>('#btn-scanlines')!;
  const btnReset = document.querySelector<HTMLButtonElement>('#btn-reset')!;
  const btnAudio = document.querySelector<HTMLButtonElement>('#btn-audio')!;
  const mixMusic = document.querySelector<HTMLInputElement>('#mix-music')!;
  const mixSfx = document.querySelector<HTMLInputElement>('#mix-sfx')!;
  const vgmFile = document.querySelector<HTMLInputElement>('#vgm-file')!;
  const telemetryEl = document.querySelector<HTMLElement>('#telemetry')!;
  const scanlinesOverlay =
    document.querySelector<HTMLElement>('#scanlines-overlay')!;
  const btnAttract = document.querySelector<HTMLButtonElement>('#btn-attract')!;
  const toolbarEl = document.querySelector<HTMLElement>('#remaster-toolbar')!;
  const btnToolbarToggle = document.querySelector<HTMLButtonElement>(
    '#btn-toolbar-toggle',
  );
  const btnMobileAttract = document.querySelector<HTMLButtonElement>(
    '#btn-mobile-attract',
  );
  const btnMobileCamera =
    document.querySelector<HTMLButtonElement>('#btn-mobile-camera');
  const btnMobileReset =
    document.querySelector<HTMLButtonElement>('#btn-mobile-reset');
  const touchBoostButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.touch-boost-btn'),
  );
  const activeBoostPointers = new Set<number>();
  const mobileInitialsBar = document.querySelector<HTMLElement>(
    '#mobile-initials-bar',
  );
  const mobileInitialsInput = document.querySelector<HTMLInputElement>(
    '#mobile-initials-input',
  );
  const btnMobileSaveScore = document.querySelector<HTMLButtonElement>(
    '#btn-mobile-save-score',
  );
  const hbAttractMenu = document.querySelector<HTMLElement>(
    '#hamsterball-attract-menu',
  );
  const btnHbMenu = document.querySelector<HTMLButtonElement>(
    '#btn-hamsterball-menu',
  );
  const btnHbClose = document.querySelector<HTMLButtonElement>(
    '#btn-hamsterball-close',
  );
  const hbModal = document.querySelector<HTMLElement>('#hamsterball-modal');
  if (HAMSTERBALL_AVAILABLE)
    document.documentElement.style.setProperty(
      '--hb-score-ball',
      `url("${new URL(`${HAMSTERBALL_ASSET_BASE}Textures/ScoreBall.png`, document.baseURI).href}")`,
    );
  const hbCourseList = document.querySelector<HTMLElement>(
    '#hamsterball-course-list',
  );

  let hbProgress = loadHamsterballProgress(window.localStorage);
  const hbDifficulty =
    document.querySelector<HTMLSelectElement>('#hb-difficulty');
  const hbArenaButtons = [
    {
      index: 101,
      button: document.querySelector<HTMLButtonElement>('#btn-hb-dizzy-arena'),
    },
    {
      index: 102,
      button: document.querySelector<HTMLButtonElement>('#btn-hb-tower-arena'),
    },
    {
      index: 105,
      button: document.querySelector<HTMLButtonElement>('#btn-hb-expert-arena'),
    },
    {
      index: 104,
      button: document.querySelector<HTMLButtonElement>('#btn-hb-neon-arena'),
    },
    {
      index: 103,
      button: document.querySelector<HTMLButtonElement>('#btn-hb-up-arena'),
    },
  ];
  function updateHbProgressUi() {
    if (hbDifficulty) hbDifficulty.value = hbProgress.difficulty;
    const group = document.querySelector('#chachaball-course-options');
    for (const { index, button } of hbArenaButtons) {
      const arena = getHamsterballCourse(index)!;
      const unlocked = hamsterballArenaIsUnlocked(hbProgress, arena);
      if (
        group &&
        unlocked &&
        !group.querySelector(`option[value="hb-${index}"]`)
      ) {
        const option = document.createElement('option');
        option.value = `hb-${index}`;
        option.textContent = `CB · ${arena.name} (2P)`;
        group.append(option);
      }
      if (button) {
        button.disabled = !unlocked;
        button.textContent = `${arena.name.toUpperCase()} · ${unlocked ? '2P' : 'LOCKED'}`;
      }
    }

    for (const row of document.querySelectorAll<HTMLElement>(
      '.hb-course-row',
    )) {
      const base = getHamsterballCourse(Number(row.dataset.hbCourse));
      const info = row.querySelector('.hb-course-meta');
      if (base && info) {
        const course = withHamsterballDifficulty(base, hbProgress.difficulty);
        info.textContent = `${course.timerSeconds}s · Par ${course.parSeconds}s`;
      }
    }
  }
  updateHbProgressUi();
  const controller = new AbortController();
  const { signal } = controller;

  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false });
  const audio = createRemasterAudio(import.meta.env.BASE_URL);
  const hamsterballAudio = createHamsterballAudio();
  let audioMuted = false;

  const attract3D = createAttract3DScene(
    engine,
    loadHighScores(window.localStorage),
  );
  const amigaDemo3D = createAmigaDemo3DScene(engine);
  const victory3D = createVictory3DScene(engine);

  let currentCourse: RemasterCourseIndex = 1;
  let activeHamsterballCourse: number | null = null;
  let activeHamsterballCarryTimes: readonly [number, number] = [0, 0];
  let activeHamsterballMeta: ReturnType<typeof getHamsterballCourse>;
  const activeHamsterballResources = createHamsterballCourseResources();
  let screenMode: RemasterScreenMode = 'attract';
  let attractCycle = createAttractCycle(1, 'flyover');
  let attractSwitching = false;
  let lastTrackerAttractStage: 'amigaDemo' | 'showcase' | null = null;
  let autoAdvanceTimer = -1;
  let autoAdvancing = false;
  let levelLoading = false;
  let victoryShownForRun = false;
  let twoPlayers = false;
  let timerFrozen = false;
  let scanlinesEnabled = true;
  let controls: RemasterPlayerControls = { ...DEFAULT_REMASTER_CONTROLS };
  let cameraPreset: PracticeCameraPreset = 'arcade';
  let fov = practiceLens.initial;

  function prepareLevel(rawTerrain: PracticeTerrain) {
    const displayTerrain: PracticeTerrain =
      rawTerrain.level === undefined
        ? { ...rawTerrain, cells: practiceDisplayTerrain(rawTerrain) }
        : rawTerrain.level === 'intermediate'
          ? { ...rawTerrain, cells: intermediateDisplayTerrain(rawTerrain) }
          : rawTerrain.level === 'level3'
            ? { ...rawTerrain, cells: level3DisplayTerrain(rawTerrain.cells) }
            : rawTerrain.level === 'level4'
              ? { ...rawTerrain, cells: level4DisplayTerrain(rawTerrain.cells) }
              : rawTerrain.level === 'level5'
                ? {
                    ...rawTerrain,
                    cells: level5DisplayTerrain(rawTerrain.cells),
                  }
                : rawTerrain.level === 'level6'
                  ? {
                      ...rawTerrain,
                      cells: level6DisplayTerrain(rawTerrain.cells),
                    }
                  : rawTerrain;
    return practiceTerrainToRemasterLevel(displayTerrain);
  }

  statusEl.textContent = 'LOADING COURSE…';
  const [initialTerrain, rollingActors] = await Promise.all([
    loadCourseTerrain(currentCourse),
    loadCourseActors(),
  ]);
  let terrain = initialTerrain;
  let level = prepareLevel(terrain);

  let view: ReturnType<typeof createRemasterScene> | HamsterballSceneView =
    createRemasterScene(engine, terrain, rollingActors);
  view.camera.select(cameraPreset);
  view.camera.setFov(fov);

  statusEl.textContent = 'PREPARING ARENA…';
  let physics: HavokRemasterBackend | HavokHamsterballBackend =
    await createHavokBackend(view.scene, level, twoPlayers);
  let sim: RemasterSimulationLike = createRemasterSimulation(
    level,
    physics,
    twoPlayers,
  );
  sim.setTimerFrozen(timerFrozen);

  const heldKeys = new Set<string>();
  const touchState = createTouchTrackballState();
  let isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;
  let lastTouchEndMs = -1000;
  let mobileScoreSaved = false;
  let mouseDx = 0;
  let mouseDy = 0;
  const agilitySlider = document.getElementById(
    'agility-slider',
  ) as HTMLInputElement | null;
  const agilityValEl = document.getElementById('agility-val');
  let agilityFactor = agilitySlider ? Number(agilitySlider.value) / 100 : 1.15;
  let rafId = 0;
  let lastTime = performance.now();
  let accumulator = 0;
  let disposed = false;

  const camForward = Vector3.Zero();

  function unlockAudio() {
    hamsterballAudio.unlock();
    void audio.unlock().catch((err) => {
      console.warn('AudioWorklet init skipped:', err);
    });
  }

  function setDrawerOpen(open: boolean) {
    toolbarEl.classList.toggle('drawer-open', open);
    btnToolbarToggle?.setAttribute('aria-expanded', String(open));
  }

  function clearTouchBoostButtons() {
    activeBoostPointers.clear();
    setTouchButtonBoost(touchState, false);
    for (const btn of touchBoostButtons) {
      btn.classList.remove('boost-active');
    }
  }

  function setHbModalOpen(open: boolean) {
    if (hbModal) hbModal.hidden = !open;
    btnHbMenu?.setAttribute('aria-expanded', String(open));
  }

  function enterAttractMode() {
    screenMode = 'attract';
    victoryShownForRun = false;
    mobileScoreSaved = false;
    autoAdvanceTimer = -1;
    autoAdvancing = false;
    audio.stopAmigaTracker();
    hamsterballAudio.stop();
    resetTouchTrackball(touchState);
    clearTouchBoostButtons();
    setDrawerOpen(false);
    setHbModalOpen(false);
    attractCycle = createAttractCycle(currentCourse, 'flyover');
    if (activeHamsterballCourse !== null) {
      activeHamsterballCourse = null;
      releaseHamsterballCourseResources(activeHamsterballResources);
      void loadLevel(currentCourse, [0, 0]);
      return;
    }
    bannerEl.hidden = true;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
    view.camera.select('arcade');
    attract3D.setHighScores(loadHighScores(window.localStorage));
    attract3D.setMode(
      attractCycle.stage,
      attractCycle.course,
      CAMERA_LABELS[attractCycle.cameraPreset],
    );
    updateHud();
  }

  function openVictory3D(p1Score: number, p2Score?: number, gameOver = false) {
    screenMode = 'victory';
    victoryShownForRun = true;
    mobileScoreSaved = false;
    autoAdvanceTimer = -1;
    resetTouchTrackball(touchState);
    clearTouchBoostButtons();
    setDrawerOpen(false);
    bannerEl.hidden = true;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
    hamsterballAudio.stop();
    audio.playAmigaTracker('victory');
    victory3D.configure(p1Score, twoPlayers ? p2Score : undefined, {
      gameOver,
      course: currentCourse,
    });
    if (mobileInitialsInput) {
      mobileInitialsInput.value = victory3D.initials;
    }
    updateHud();
  }

  async function startGameFrom3DMenu(
    course: RemasterCourseIndex,
    multiplayer: boolean,
  ) {
    unlockAudio();
    screenMode = 'playing';
    victoryShownForRun = false;
    mobileScoreSaved = false;
    autoAdvanceTimer = -1;
    autoAdvancing = false;
    resetTouchTrackball(touchState);
    clearTouchBoostButtons();
    setDrawerOpen(false);
    const needsReload =
      course !== currentCourse || activeHamsterballCourse !== null;
    const needsModeChange = multiplayer !== twoPlayers;
    twoPlayers = multiplayer;
    activeHamsterballCourse = null;
    releaseHamsterballCourseResources(activeHamsterballResources);
    hamsterballAudio.stop();
    setHbModalOpen(false);
    view.camera.select(cameraPreset);
    if (needsReload) {
      await loadLevel(course, [0, 0]);
    } else if (needsModeChange) {
      await rebuildSession([0, 0]);
    } else {
      sim.reset();
      sim.setTimerFrozen(timerFrozen);
      audio.playLevelTheme(currentCourse);
      updateToolbarLabels();
    }
    updateHud();
  }

  function cycleGameplayCamera() {
    if (activeHamsterballCourse !== null) return;
    cameraPreset = nextPracticeCamera(cameraPreset, twoPlayers);
    view.camera.select(cameraPreset);
    updateToolbarLabels();
  }

  function updateToolbarLabels() {
    if (activeHamsterballCourse !== null) {
      const hbMeta = getHamsterballCourse(activeHamsterballCourse);
      levelSelect.value = `hb-${activeHamsterballCourse}`;
      levelLabelEl.textContent = `CHACHABALL ${hbMeta?.kind === 'arena' ? 'ARENA' : getHamsterballCourseNumber(activeHamsterballCourse)} · ${(hbMeta?.name ?? 'RACE').toUpperCase()}${hbMeta?.preview ? ' · APERÇU EN COURS' : ''}`;
    } else {
      levelSelect.value = String(currentCourse);
      levelLabelEl.textContent = `LEVEL ${currentCourse} · ${level.name.toUpperCase()}`;
    }
    const chaChaCamera = activeHamsterballCourse !== null;
    btnCamera.textContent = chaChaCamera
      ? 'Camera: ChaChaBall'
      : `Camera: ${CAMERA_LABELS[cameraPreset]} (C)`;
    btnCamera.disabled = chaChaCamera;
    if (btnMobileCamera) {
      btnMobileCamera.textContent = chaChaCamera ? 'ChaChaBall' : 'Cam';
      btnMobileCamera.disabled = chaChaCamera;
    }
    btnPlayers.textContent = `Mode: ${twoPlayers ? '2P' : '1P'}`;
    btnTimer.textContent = timerFrozen
      ? 'Timer: Infinite ∞ (T)'
      : 'Timer: Regular (T)';
    btnScanlines.textContent = scanlinesEnabled
      ? 'Scanlines: ON (S)'
      : 'Scanlines: OFF (S)';
    scanlinesOverlay.hidden = !scanlinesEnabled;
    p1ControlSelect.value = controls.p1;
    p2ControlSelect.value = controls.p2;
    p2ControlWrap.hidden = !twoPlayers;
    p2HudBlock.hidden = !twoPlayers;
    btnAudio.textContent = audioMuted ? 'Audio: Muted (M)' : 'Audio: ON (M)';
  }

  async function loadLevel(
    course: RemasterCourseIndex,
    carryScores: readonly [number, number] = [0, 0],
  ) {
    levelLoading = true;
    hamsterballAudio.stop();
    try {
      statusEl.textContent = `LOADING LEVEL ${course}…`;
      const nextTerrain = await loadCourseTerrain(course);
      const nextLevel = prepareLevel(nextTerrain);
      physics.dispose();
      view.dispose();
      releaseHamsterballCourseResources(activeHamsterballResources);
      terrain = nextTerrain;
      level = nextLevel;
      view = createRemasterScene(engine, terrain, rollingActors);
      view.camera.select(
        screenMode === 'attract' ? attractCycle.cameraPreset : cameraPreset,
      );
      view.camera.setFov(fov);
      physics = await createHavokBackend(view.scene, level, twoPlayers);
      currentCourse = course;
      sim = createRemasterSimulation(
        level,
        physics,
        twoPlayers,
        Math.random,
        carryScores,
      );
      sim.setTimerFrozen(timerFrozen);
      accumulator = 0;
      autoAdvanceTimer = -1;
      if (screenMode === 'playing') {
        audio.playLevelTheme(currentCourse);
      }
      updateToolbarLabels();
    } finally {
      levelLoading = false;
    }
  }

  async function loadHamsterballLevel(
    hbIndex: number,
    multiplayer = twoPlayers,
    carryScores: readonly [number, number] = [0, 0],
    carryTimes: readonly [number, number] = [0, 0],
  ) {
    const base = getHamsterballCourse(hbIndex);
    if (!base) return;
    const meta = {
      ...withHamsterballDifficulty(
        base,
        base.kind === 'arena' ? 'normal' : hbProgress.difficulty,
      ),
      secretAlreadyUnlocked: hamsterballSecretIsUnlocked(
        hbProgress,
        base.index,
      ),
    };
    if (base.kind === 'arena') {
      if (!hamsterballArenaIsUnlocked(hbProgress, base)) {
        statusEl.textContent = 'ARENA LOCKED';
        return;
      }
      multiplayer = true;
    }
    if (!HAMSTERBALL_AVAILABLE) {
      statusEl.textContent = 'CHACHABALL UNAVAILABLE';
      return;
    }
    levelLoading = true;
    hamsterballAudio.stop();
    try {
      unlockAudio();
      screenMode = 'playing';
      victoryShownForRun = false;
      mobileScoreSaved = false;
      autoAdvanceTimer = -1;
      autoAdvancing = false;
      twoPlayers = multiplayer;
      resetTouchTrackball(touchState);
      clearTouchBoostButtons();
      setDrawerOpen(false);
      setHbModalOpen(false);
      statusEl.textContent = `LOADING CHACHABALL ${hbIndex}…`;

      const res = await fetch(
        `${HAMSTERBALL_ASSET_BASE}Levels/${meta.meshWorldFile}`,
      );
      if (!res.ok) {
        throw new Error(`Unable to load ${meta.meshWorldFile} (${res.status})`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      let world = worldForHamsterballDifficulty(
        parseMeshWorld(bytes),
        meta.difficulty ?? 'normal',
      );
      if (meta.kind === 'arena') {
        world = { ...world, arena: true };
        const marker = world.markers.find((m) => m.name === 'STANDS');
        if (marker) {
          const response = await fetch(
            `${HAMSTERBALL_ASSET_BASE}Levels/Arena-Stands.MESHWORLD`,
          );
          if (!response.ok)
            throw new Error('Unable to load Arena-Stands.MESHWORLD');
          world = {
            ...mergeSubMeshWorld(
              world,
              themeArenaModel(
                parseMeshWorld(new Uint8Array(await response.arrayBuffer())),
                world,
              ),
              marker.position,
            ),
            arena: true,
          };
        }
      }
      if (meta.kind === 'arena') {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Levels/Arena-SpawnPlatform.MESHWORLD`,
        );
        if (!response.ok)
          throw new Error('Unable to load Arena-SpawnPlatform.MESHWORLD');
        world = {
          ...world,
          arenaSpawnMesh: themeArenaModel(
            parseMeshWorld(new Uint8Array(await response.arrayBuffer())),
            world,
          ),
        };
      }
      if (world.badBalls.length > 0) {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Meshes/8Ball.MESH`,
        );
        if (!response.ok) throw new Error('Unable to load 8Ball.MESH');
        world = {
          ...world,
          badBallMesh: parseNativeMesh(
            new Uint8Array(await response.arrayBuffer()),
          ),
        };
      }
      if (world.mousetraps.length > 0) {
        const trapRes = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Levels/MouseTrap.MESHWORLD`,
        );
        if (!trapRes.ok) throw new Error('Unable to load MouseTrap.MESHWORLD');
        world = {
          ...world,
          mousetrapMesh: parseMeshWorld(
            new Uint8Array(await trapRes.arrayBuffer()),
          ),
        };
      }
      if (
        world.markers.some((m) => m.name.toUpperCase().startsWith('GLUEBIE'))
      ) {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Levels/Level3-Gluebie.MESHWORLD`,
        );
        if (!response.ok)
          throw new Error('Unable to load Level3-Gluebie.MESHWORLD');
        world = {
          ...world,
          gluebieMesh: parseMeshWorld(
            new Uint8Array(await response.arrayBuffer()),
          ),
        };
      }
      if (world.markers.some((m) => m.name.toUpperCase() === 'SIGN-TARPIT')) {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Levels/PopupSign.MESHWORLD`,
        );
        if (!response.ok) throw new Error('Unable to load PopupSign.MESHWORLD');
        world = {
          ...world,
          popupSignMesh: parseMeshWorld(
            new Uint8Array(await response.arrayBuffer()),
          ),
        };
      }
      if (world.markers.some((m) => /^(GLUEBIE|TARBUBBLE)/i.test(m.name))) {
        const [bubble, coating] = await Promise.all(
          ['TarBubble', 'Sphere+Tar'].map(async (name) => {
            const response = await fetch(
              `${HAMSTERBALL_ASSET_BASE}Meshes/${name}.MESH`,
            );
            if (!response.ok) throw new Error(`Unable to load ${name}.MESH`);
            return parseNativeMesh(
              new Uint8Array(await response.arrayBuffer()),
            );
          }),
        );
        world = { ...world, tarBubbleMesh: bubble!, tarCoatingMesh: coating! };
      }
      if (meta.subMeshes?.some((ref) => ref.motion === 'towerDrawbridge')) {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Meshes/YellowLink.MESH`,
        );
        if (!response.ok) throw new Error('Unable to load YellowLink.MESH');
        world = {
          ...world,
          bridgeChainMesh: parseNativeMesh(
            new Uint8Array(await response.arrayBuffer()),
          ),
        };
      }
      if (world.markers.some((m) => m.name.toUpperCase() === 'CHOMPER')) {
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}Meshes/Chomper.MESH`,
        );
        if (!response.ok) throw new Error('Unable to load Chomper.MESH');
        world = {
          ...world,
          chomperMesh: parseNativeMesh(
            new Uint8Array(await response.arrayBuffer()),
          ),
        };
      }
      const movingProps: HamsterballMovingProp[] = [];
      for (const ref of meta.subMeshes ?? []) {
        const markers = world.markers.filter((m) =>
          matchesHamsterballMarker(m.name, ref),
        );
        if (!markers.length) continue;
        const response = await fetch(
          `${HAMSTERBALL_ASSET_BASE}${ref.meshWorldFile.endsWith('.MESH') ? 'Meshes' : 'Levels'}/${ref.meshWorldFile}`,
        );
        if (!response.ok)
          throw new Error(`Unable to load ${ref.meshWorldFile}`);
        const buffer = new Uint8Array(await response.arrayBuffer());
        const source = ref.meshWorldFile.endsWith('.MESH')
          ? { ...world, ...parseNativeMesh(buffer), markers: [] }
          : parseMeshWorld(buffer);
        for (const marker of markers) {
          // The wheel axle is fixed; only WATERWHEEL/WHEELEMBED rotate.
          if (ref.motion === 'waterwheel')
            world = mergeSubMeshWorld(
              world,
              {
                ...source,
                batches: source.batches.filter((b) =>
                  b.name.startsWith('S:AXLE'),
                ),
              },
              marker.position,
            );
          const subWorld =
            ref.motion === 'waterwheel'
              ? {
                  ...source,
                  batches: source.batches.filter(
                    (b) => !b.name.startsWith('S:AXLE'),
                  ),
                }
              : source;
          if (ref.motion && ref.motion !== 'static')
            movingProps.push({
              world: subWorld,
              origin: {
                x: marker.position.x + (ref.offset?.x ?? 0),
                y: marker.position.y + (ref.offset?.y ?? 0),
                z: marker.position.z + (ref.offset?.z ?? 0),
              },
              markerName: marker.name,
              motion: ref.motion,
              yaw:
                ((ref.motion === 'upSpeedCylinder'
                  ? speedCylinderHeading(marker.rotation.y)
                  : -marker.rotation.y) *
                  Math.PI) /
                180,
              ...(ref.motion === 'upSpeedCylinder'
                ? {
                    cylinderHeadingDegrees: speedCylinderHeading(
                      marker.rotation.y,
                    ),
                  }
                : {}),
              ...(ref.motion === 'neonFloor'
                ? { neonDormant: marker.name.trim() === 'DFLOOR4' }
                : {}),
              ...(ref.motion === 'upLifter'
                ? {
                    lifterTravelSource:
                      Number.parseInt(marker.name.slice(6), 10) || 0,
                  }
                : {}),
              swirlDegreesPerTick:
                hbProgress.difficulty === 'pipsqueak' ? 0.25 : 0.5,
            });
          else world = mergeSubMeshWorld(world, subWorld, marker.position);
        }
      }

      physics.dispose();
      view.dispose();
      activeHamsterballCourse = hbIndex;
      activeHamsterballMeta = meta;
      activeHamsterballResources.world = world;
      activeHamsterballResources.movingProps = movingProps;
      view = createHamsterballScene(
        engine,
        world,
        `${HAMSTERBALL_ASSET_BASE}Textures/`,
        movingProps,
      );
      view.camera.select(cameraPreset);
      view.camera.setFov(fov);
      physics = await createHamsterballPhysics(
        view.scene,
        world,
        twoPlayers,
        movingProps,
      );
      sim = createHamsterballSimulation(
        world,
        meta,
        physics,
        twoPlayers,
        carryScores,
        Math.random,
        movingProps,
        carryTimes,
      );
      activeHamsterballCarryTimes = carryTimes;
      sim.setTimerFrozen(timerFrozen);
      accumulator = 0;
      autoAdvanceTimer = -1;
      audio.stopLevelTheme();
      hamsterballAudio.playTheme(meta.musicIndex ?? hbIndex);
      updateToolbarLabels();
      updateHud();
    } finally {
      levelLoading = false;
    }
  }

  async function rebuildSession(
    carryScores: readonly [number, number] = [0, 0],
  ) {
    if (activeHamsterballCourse !== null && activeHamsterballResources.world) {
      const meta = activeHamsterballMeta;
      if (meta) {
        physics.dispose();
        physics = await createHamsterballPhysics(
          view.scene,
          activeHamsterballResources.world,
          twoPlayers,
          activeHamsterballResources.movingProps,
        );
        sim = createHamsterballSimulation(
          activeHamsterballResources.world,
          meta,
          physics,
          twoPlayers,
          carryScores,
          Math.random,
          activeHamsterballResources.movingProps,
          activeHamsterballCarryTimes,
        );
        sim.setTimerFrozen(timerFrozen);
        accumulator = 0;
        autoAdvanceTimer = -1;
        updateToolbarLabels();
        return;
      }
    }
    physics.dispose();
    physics = await createHavokBackend(view.scene, level, twoPlayers);
    sim = createRemasterSimulation(
      level,
      physics,
      twoPlayers,
      Math.random,
      carryScores,
    );
    sim.setTimerFrozen(timerFrozen);
    accumulator = 0;
    autoAdvanceTimer = -1;
    audio.playLevelTheme(currentCourse);
    updateToolbarLabels();
  }

  function projectScreenToWorld(
    sx: number,
    sy: number,
    player: 1 | 2,
  ): { x: number; z: number } {
    view.getCameraForwardToRef(camForward, player);
    let fx = camForward.x;
    let fz = camForward.z;
    const len = Math.hypot(fx, fz);
    if (len < 0.001) {
      fx = Math.SQRT1_2;
      fz = Math.SQRT1_2;
    } else {
      fx /= len;
      fz /= len;
    }
    // Left-handed BabylonJS: screen-right = (fz, -fx), screen-up = (fx, fz).
    const rightX = fz;
    const rightZ = -fx;
    return {
      x: sx * rightX - sy * fx,
      z: sx * rightZ - sy * fz,
    };
  }

  function readGamepad(index: number): {
    x: number;
    y: number;
    boost: boolean;
  } {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[index];
    if (!pad) return { x: 0, y: 0, boost: false };
    const deadzone = 0.12;
    let gx = Math.abs(pad.axes[0] ?? 0) > deadzone ? (pad.axes[0] ?? 0) : 0;
    let gy = Math.abs(pad.axes[1] ?? 0) > deadzone ? (pad.axes[1] ?? 0) : 0;
    if (pad.buttons[14]?.pressed) gx -= 1;
    if (pad.buttons[15]?.pressed) gx += 1;
    if (pad.buttons[12]?.pressed) gy -= 1;
    if (pad.buttons[13]?.pressed) gy += 1;
    const boost = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);
    return { x: gx, y: gy, boost };
  }

  function sampleForControl(
    mode: RemasterControlMode,
    allowKeyboardFallback: boolean,
    player: 1 | 2 = 1,
  ): PlayerInput {
    let sx = 0;
    let sy = 0;
    let boost = false;

    if (mode === 'trackpad') {
      if (Math.abs(mouseDx) > 0.01 || Math.abs(mouseDy) > 0.01) {
        const gain = agilityFactor / 28;
        sx += Math.max(-1, Math.min(1, mouseDx * gain));
        sy += Math.max(-1, Math.min(1, mouseDy * gain));
        mouseDx *= 0.45;
        mouseDy *= 0.45;
      }
      const touch = sampleTouchTrackball(touchState, agilityFactor);
      sx = Math.max(-1, Math.min(1, sx + touch.sx));
      sy = Math.max(-1, Math.min(1, sy + touch.sy));
      if (touch.boost || heldKeys.has('Space')) boost = true;
      if (allowKeyboardFallback) {
        const kb = readKeyboardScreenInput(heldKeys, 'keyboard');
        sx += kb.x;
        sy += kb.y;
        boost = boost || kb.boost;
      }
    } else if (mode === 'keyboard' || mode === 'arrows' || mode === 'wasd') {
      const kb = readKeyboardScreenInput(heldKeys, mode);
      sx = kb.x;
      sy = kb.y;
      boost = kb.boost;
    } else if (mode === 'gamepad1' || mode === 'gamepad2') {
      const pad = readGamepad(mode === 'gamepad1' ? 0 : 1);
      sx = pad.x;
      sy = pad.y;
      boost = pad.boost;
    }

    const world = projectScreenToWorld(sx, sy, player);
    return { x: world.x, z: world.z, boost, agility: agilityFactor };
  }

  function sampleInputs(): PlayerInput[] {
    if (!twoPlayers) {
      return [sampleForControl(controls.p1, true)];
    }
    // In 2P mode each player strictly reads only their own assigned device.
    return [
      sampleForControl(controls.p1, false),
      sampleForControl(controls.p2, false, 2),
    ];
  }

  function updateHud() {
    const snap = sim.snapshot;
    const p1 = snap.players[0];
    const p2 = snap.players[1];
    scoreEl.textContent = String(p1?.score ?? 0);
    if (p2) {
      scoreP2El.textContent = `${p2.score} · ${Math.ceil(p2.remainingTime)}s`;
    }
    const secs = Math.ceil(p1?.remainingTime ?? snap.remainingTime);
    const frozenSuffix = timerFrozen ? ' ∞' : '';
    timerEl.textContent = twoPlayers
      ? `P1 ${secs}s · P2 ${Math.ceil(p2?.remainingTime ?? 0)}s${frozenSuffix}`
      : `${secs}${frozenSuffix}`;
    timerEl.classList.toggle(
      'low-time',
      Math.min(secs, p2 ? Math.ceil(p2.remainingTime) : secs) <= 10 &&
        snap.phase === 'playing',
    );

    scoreEl
      .closest('header')
      ?.classList.toggle('hb-arena-hud', Boolean(snap.hamsterballArena));
    if (snap.hamsterballArena) {
      scoreP2El.textContent = String(p2?.score ?? 0);
      timerEl.textContent = Math.max(0, snap.remainingTime).toFixed(1);
    }

    for (const btn of touchBoostButtons) {
      btn.hidden = !(isTouchDevice && screenMode === 'playing');
    }
    if (hbAttractMenu) {
      hbAttractMenu.hidden = screenMode !== 'attract' || !HAMSTERBALL_AVAILABLE;
      if (screenMode !== 'attract') setHbModalOpen(false);
    }
    if (mobileInitialsBar) {
      mobileInitialsBar.hidden = !(
        isTouchDevice &&
        screenMode === 'victory' &&
        !mobileScoreSaved
      );
    }

    if (screenMode === 'attract') {
      statusEl.textContent = 'ATTRACT';
      bannerEl.hidden = true;
    } else if (screenMode === 'victory') {
      statusEl.textContent = 'VICTORY!';
      bannerEl.hidden = true;
    } else if (
      activeHamsterballCourse !== null &&
      (snap.hamsterballSecretMessageSeconds ?? 0) > 0
    ) {
      bannerEl.hidden = false;
      bannerTitle.textContent = 'ARENA UNLOCKED!';
      bannerSub.textContent =
        activeHamsterballCourse === 5
          ? 'Tower Arena unlocked'
          : 'Secret route discovered';
    } else if (snap.phase === 'opening' && activeHamsterballCourse !== null) {
      statusEl.textContent =
        snap.openingProgress >= 0.6
          ? twoPlayers
            ? 'CHACHA & DÉDÉ'
            : 'MEET CHACHA'
          : 'FLYOVER';
      bannerEl.hidden = snap.openingProgress >= 0.6;
      bannerTitle.textContent =
        getHamsterballCourse(activeHamsterballCourse)?.name.toUpperCase() ??
        'CHACHABALL';
      bannerSub.textContent = 'Finish to start · Space to skip';
    } else if (snap.phase === 'opening') {
      statusEl.textContent = 'FLYOVER';
      bannerEl.hidden = false;
      bannerTitle.textContent = level.name.toUpperCase();
      const showcase = getCourseShowcase(currentCourse);
      bannerSub.textContent = isTouchDevice
        ? `${showcase.subtitle} · Drag to roll · Hold BOOST or 2nd finger`
        : `${showcase.subtitle} · Space to roll!`;
    } else if (snap.phase === 'finished') {
      statusEl.textContent = snap.hamsterballArena ? 'MATCH OVER' : 'GOAL!';
      bannerEl.hidden = false;
      bannerTitle.textContent = snap.hamsterballArena
        ? `PLAYER ${snap.hamsterballArena.winner ?? 1} WINS!`
        : `GOAL! SCORE ${p1?.score ?? 0}`;
      bannerSub.textContent =
        activeHamsterballMeta?.kind === 'arena'
          ? 'Rumble complete!'
          : activeHamsterballCourse !== null
            ? getNextHamsterballCourse(activeHamsterballCourse)
              ? `Next: ${getNextHamsterballCourse(activeHamsterballCourse)!.name}… (${isTouchDevice ? 'Tap' : 'Space'} to continue now)`
              : 'All available ChaChaBall courses completed!'
            : currentCourse < 6
              ? isTouchDevice
                ? `Advancing to Level ${currentCourse + 1}… (Tap to continue)`
                : `Advancing to Level ${currentCourse + 1}… (Space to continue now)`
              : 'All 6 courses completed!';
    } else if (snap.hamsterballArena && snap.phase === 'playing') {
      statusEl.textContent = snap.hamsterballArena.suddenDeath
        ? 'TIE BREAKER!'
        : 'RUMBLE';
      bannerEl.hidden = !snap.hamsterballArena.suddenDeath;
      bannerTitle.textContent = 'TIE BREAKER!';
      bannerSub.textContent = 'Next point wins';
    } else if (snap.phase === 'gameOver') {
      statusEl.textContent = 'TIME UP';
      bannerEl.hidden = false;
      bannerTitle.textContent = 'GAME OVER';
      bannerSub.textContent = 'Press R to try again';
    } else {
      statusEl.textContent =
        p1?.life === 'shattered'
          ? 'SHATTERED'
          : p1?.life === 'melting'
            ? activeHamsterballCourse !== null
              ? 'SINKING'
              : 'DISSOLVING'
            : p1?.life === 'suctioned'
              ? 'SUCTIONED'
              : p1?.life === 'falling'
                ? 'FALLING'
                : p1?.life === 'respawning'
                  ? 'RESPAWN'
                  : 'PLAYING';
      bannerEl.hidden = true;
    }

    if (p1) {
      const speed = Math.hypot(p1.velocity.x, p1.velocity.z);
      telemetryEl.textContent = `${speed.toFixed(1)} c/s · ${p1.grounded ? 'GND' : 'AIR'}`;
    }
  }

  function tick(now: number) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (screenMode === 'attract') {
      audio.updateRolling(0, false);
      const prevStage = attractCycle.stage;
      const prevCam = attractCycle.cameraPreset;
      const next = stepAttractCycle(attractCycle, dt);
      attractCycle = next.state;

      if (next.courseChanged && !attractSwitching) {
        attractSwitching = true;
        void loadLevel(attractCycle.course).finally(() => {
          attractSwitching = false;
        });
      }
      if (attractCycle.stage === 'aiDemo' && prevStage !== 'aiDemo') {
        sim.reset();
        sim.setTimerFrozen(true);
        sim.skipOpening();
        accumulator = 0;
        view.camera.select(attractCycle.cameraPreset);
      } else if (
        attractCycle.stage === 'aiDemo' &&
        attractCycle.cameraPreset !== prevCam
      ) {
        view.camera.select(attractCycle.cameraPreset);
      } else if (attractCycle.stage === 'flyover' && prevStage !== 'flyover') {
        view.camera.select('arcade');
      }

      attract3D.setMode(
        attractCycle.stage,
        attractCycle.course,
        CAMERA_LABELS[attractCycle.cameraPreset],
      );
      attract3D.update(dt);
      updateHud();

      if (attractCycle.stage === 'flyover') {
        const flySnap = {
          ...sim.snapshot,
          phase: 'opening' as const,
          openingProgress: attractCycle.flyoverProgress,
        };
        view.sync(flySnap, dt);
        engine.beginFrame();
        try {
          view.scene.render();
          attract3D.scene.render();
        } finally {
          engine.endFrame();
        }
      } else if (attractCycle.stage === 'aiDemo') {
        const mainLayer = level.heightLayers[0];
        const sampleH = (wx: number, wz: number) =>
          mainLayer ? sampleLayerHeight(mainLayer, wx, wz) : 0;
        accumulator += dt;
        const fixed = REMASTER_PHYSICS.fixedStepSeconds;
        let aiSnap = sim.snapshot;
        while (accumulator >= fixed) {
          const p = aiSnap.players[0];
          const cmd = p
            ? computeAttractAiInput(
                p.position,
                p.velocity,
                level.direction,
                sampleH,
              )
            : { x: 0, z: 0, boost: false };
          aiSnap = sim.step(fixed, [
            { x: cmd.x, z: cmd.z, boost: cmd.boost, agility: 0.78 },
          ]);
          accumulator -= fixed;
        }
        view.sync(aiSnap, dt);
        engine.beginFrame();
        try {
          view.scene.render();
          attract3D.scene.render();
        } finally {
          engine.endFrame();
        }
      } else if (attractCycle.stage === 'amigaDemo') {
        if (lastTrackerAttractStage !== 'amigaDemo') {
          amigaDemo3D.resetScroll();
          audio.playAmigaTracker('demo');
          lastTrackerAttractStage = 'amigaDemo';
        }
        amigaDemo3D.setScanlines(scanlinesEnabled);
        amigaDemo3D.update(dt);
        engine.beginFrame();
        try {
          amigaDemo3D.scene.render();
        } finally {
          engine.endFrame();
        }
      } else {
        if (lastTrackerAttractStage !== 'showcase') {
          audio.playAmigaTracker('showcase');
          lastTrackerAttractStage = 'showcase';
        }
        engine.beginFrame();
        try {
          attract3D.scene.render();
        } finally {
          engine.endFrame();
        }
      }
      if (
        attractCycle.stage !== 'amigaDemo' &&
        attractCycle.stage !== 'showcase'
      ) {
        if (lastTrackerAttractStage !== null) {
          audio.stopAmigaTracker();
        }
        lastTrackerAttractStage = null;
      }
      return;
    }
    if (lastTrackerAttractStage !== null) {
      audio.stopAmigaTracker();
    }
    lastTrackerAttractStage = null;

    if (screenMode === 'victory') {
      audio.updateRolling(0, false);
      victory3D.update(dt);
      updateHud();
      engine.beginFrame();
      try {
        victory3D.scene.render();
      } finally {
        engine.endFrame();
      }
      return;
    }

    accumulator += dt;
    const fixed = REMASTER_PHYSICS.fixedStepSeconds;
    let latestSnap = sim.snapshot;
    while (accumulator >= fixed) {
      latestSnap = sim.step(fixed, sampleInputs());
      if (
        activeHamsterballCourse !== null &&
        latestSnap.hamsterballSecretUnlocked &&
        !hamsterballSecretIsUnlocked(hbProgress, activeHamsterballCourse)
      ) {
        hbProgress = unlockHamsterballSecret(
          hbProgress,
          activeHamsterballCourse,
        );
        saveHamsterballProgress(window.localStorage, hbProgress);
        updateHbProgressUi();
      }
      if (latestSnap.events.length > 0) {
        if (activeHamsterballCourse !== null) {
          hamsterballAudio.handleEvents(latestSnap.events);
        } else {
          audio.handleEvents(latestSnap.events);
        }
      }
      accumulator -= fixed;
    }

    if (levelLoading || autoAdvancing) {
      // Async level transition in flight: never re-evaluate gameOver / victory
      // against the outgoing simulation.
    } else if (latestSnap.phase === 'gameOver' && !victoryShownForRun) {
      if (activeHamsterballCourse !== null) enterAttractMode();
      else
        openVictory3D(
          latestSnap.players[0]?.score ?? 0,
          latestSnap.players[1]?.score,
          true,
        );
    } else if (latestSnap.phase === 'finished') {
      if (activeHamsterballCourse !== null) {
        if (!victoryShownForRun) {
          if (autoAdvanceTimer < 0) {
            autoAdvanceTimer = AUTO_ADVANCE_DELAY_SECONDS;
          } else {
            autoAdvanceTimer -= dt;
            if (autoAdvanceTimer <= 0) {
              const next = nextHamsterballSession(
                activeHamsterballCourse,
                latestSnap.players,
              );
              if (next) {
                autoAdvancing = true;
                void loadHamsterballLevel(
                  next.index,
                  twoPlayers,
                  next.scores,
                  next.times,
                ).finally(() => {
                  autoAdvancing = false;
                });
              } else if (
                getHamsterballCourse(activeHamsterballCourse)?.kind === 'arena'
              ) {
                openVictory3D(
                  latestSnap.players[0]?.score ?? 0,
                  latestSnap.players[1]?.score,
                );
              } else {
                enterAttractMode();
              }
            }
          }
        }
      } else if (currentCourse === 6 && !victoryShownForRun) {
        openVictory3D(
          latestSnap.players[0]?.score ?? 0,
          latestSnap.players[1]?.score,
        );
      } else if (currentCourse < 6) {
        if (autoAdvanceTimer < 0) {
          autoAdvanceTimer = AUTO_ADVANCE_DELAY_SECONDS;
        } else {
          autoAdvanceTimer -= dt;
          if (autoAdvanceTimer <= 0) {
            autoAdvancing = true;
            const scores: [number, number] = [
              latestSnap.players[0]?.score ?? 0,
              latestSnap.players[1]?.score ?? 0,
            ];
            void loadLevel(
              (currentCourse + 1) as RemasterCourseIndex,
              scores,
            ).finally(() => {
              autoAdvancing = false;
            });
          }
        }
      }
    }

    const p1 = latestSnap.players[0];
    if (p1 && latestSnap.phase === 'playing' && p1.life === 'active') {
      const speed = Math.hypot(p1.velocity.x, p1.velocity.z);
      if (activeHamsterballCourse !== null) {
        audio.updateRolling(0, false);
        hamsterballAudio.updateRolling(speed, p1.grounded);
      } else {
        hamsterballAudio.updateRolling(0, false);
        audio.updateRolling(speed, p1.grounded && p1.surface !== 'ice');
      }
    } else {
      audio.updateRolling(0, false);
      hamsterballAudio.updateRolling(0, false);
    }

    // Ambience follows the session, including P2 and sinking/death states.
    const hbAmbient =
      activeHamsterballCourse !== null && latestSnap.phase === 'playing'
        ? latestSnap.hamsterballAmbient
        : undefined;
    const expertAmbient =
      (activeHamsterballCourse === 8 || activeHamsterballCourse === 105) &&
      latestSnap.phase === 'playing'
        ? latestSnap.hamsterballExpert?.ambient
        : undefined;
    hamsterballAudio.updateAmbient(
      hbAmbient?.wheel ?? 0,
      hbAmbient?.glue ?? 0,
      expertAmbient?.fan ?? 0,
      expertAmbient?.saw ?? 0,
    );
    view.sync(latestSnap, dt);
    updateHud();
    // Wrap in beginFrame/endFrame so engine.getDeltaTime() updates for scene animations (e.g. GOAL flags).
    engine.beginFrame();
    try {
      view.scene.render();
    } finally {
      engine.endFrame();
    }
  }

  // Event listeners (all scoped to AbortController for clean disposal).
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      event.preventDefault();
      isTouchDevice = true;
      unlockAudio();
      setDrawerOpen(false);
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointer events.
      }
      touchPointerDown(
        touchState,
        event.pointerId,
        event.clientX,
        event.clientY,
        performance.now(),
      );
    },
    { signal },
  );

  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      event.preventDefault();
      touchPointerMove(
        touchState,
        event.pointerId,
        event.clientX,
        event.clientY,
      );
    },
    { signal },
  );

  const handleTouchPointerEnd = (event: PointerEvent) => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    event.preventDefault();
    lastTouchEndMs = performance.now();
    const outcome = touchPointerUp(
      touchState,
      event.pointerId,
      event.clientX,
      event.clientY,
      lastTouchEndMs,
    );
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    if (screenMode === 'attract') {
      if (outcome.swipeDirection !== 0) {
        attractCycle = switchAttractStage(attractCycle, outcome.swipeDirection);
        if (attractCycle.stage === 'aiDemo') {
          sim.reset();
          sim.setTimerFrozen(true);
          sim.skipOpening();
        } else if (attractCycle.stage === 'flyover') {
          sim.reset();
        }
        view.camera.select(attractCycle.cameraPreset);
        return;
      }
      if (outcome.wasTap) {
        const action =
          attractCycle.stage === 'amigaDemo'
            ? amigaDemo3D.pickAction(px, py)
            : attract3D.pickAction(px, py);
        if (action === 'start2p') {
          void startGameFrom3DMenu(currentCourse, true);
        } else {
          void startGameFrom3DMenu(currentCourse, false);
        }
      }
      return;
    }

    if (screenMode === 'victory') {
      if (outcome.wasTap) {
        const action = victory3D.pickAction(px, py);
        if (action === 'replay') {
          void startGameFrom3DMenu(1, twoPlayers);
        } else if (action === 'attract') {
          enterAttractMode();
        }
      }
      return;
    }

    if (outcome.wasTap) {
      if (sim.snapshot.phase === 'opening') {
        sim.skipOpening();
      } else if (
        sim.snapshot.phase === 'finished' &&
        (activeHamsterballCourse !== null || currentCourse < 6) &&
        !autoAdvancing
      ) {
        autoAdvanceTimer = 0;
      }
    }
  };

  canvas.addEventListener('pointerup', handleTouchPointerEnd, { signal });
  canvas.addEventListener('pointercancel', handleTouchPointerEnd, { signal });

  canvas.addEventListener(
    'click',
    (event) => {
      // Ignore synthetic click fired immediately after a touch gesture.
      if (performance.now() - lastTouchEndMs < 400) return;
      unlockAudio();
      setDrawerOpen(false);
      const rect = canvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (screenMode === 'attract') {
        const action =
          attractCycle.stage === 'amigaDemo'
            ? amigaDemo3D.pickAction(px, py)
            : attract3D.pickAction(px, py);
        if (action === 'start2p') {
          void startGameFrom3DMenu(currentCourse, true);
        } else {
          void startGameFrom3DMenu(currentCourse, false);
        }
        return;
      }
      if (screenMode === 'victory') {
        const action = victory3D.pickAction(px, py);
        if (action === 'replay') {
          void startGameFrom3DMenu(1, twoPlayers);
        } else if (action === 'attract') {
          enterAttractMode();
        }
        return;
      }
      if (!isTouchDevice && document.pointerLockElement !== canvas) {
        void canvas.requestPointerLock?.();
      }
    },
    { signal },
  );

  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (screenMode === 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (screenMode === 'attract') {
        if (attractCycle.stage === 'amigaDemo') {
          amigaDemo3D.setHover(px, py);
        } else {
          attract3D.setHover(px, py);
        }
      } else if (screenMode === 'victory') {
        victory3D.setHover(px, py);
      }
    },
    { signal },
  );

  btnAttract.addEventListener(
    'click',
    () => {
      enterAttractMode();
    },
    { signal },
  );

  document.addEventListener(
    'mousemove',
    (event) => {
      if (document.pointerLockElement === canvas) {
        mouseDx += event.movementX;
        mouseDy += event.movementY;
      }
    },
    { signal },
  );

  window.addEventListener(
    'keydown',
    (event) => {
      unlockAudio();
      heldKeys.add(event.code);
      if (event.repeat) return;
      if (screenMode === 'attract') {
        if (event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault();
          void startGameFrom3DMenu(currentCourse, false);
        } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
          void startGameFrom3DMenu(currentCourse, true);
        } else if (event.code === 'ArrowRight') {
          attractCycle = switchAttractStage(attractCycle, 1);
          if (attractCycle.stage === 'aiDemo') {
            sim.reset();
            sim.setTimerFrozen(true);
            sim.skipOpening();
          } else if (attractCycle.stage === 'flyover') {
            sim.reset();
          }
          view.camera.select(attractCycle.cameraPreset);
        } else if (event.code === 'ArrowLeft') {
          attractCycle = switchAttractStage(attractCycle, -1);
          if (attractCycle.stage === 'aiDemo') {
            sim.reset();
            sim.setTimerFrozen(true);
            sim.skipOpening();
          } else if (attractCycle.stage === 'flyover') {
            sim.reset();
          }
          view.camera.select(attractCycle.cameraPreset);
        } else if (event.code === 'KeyS') {
          scanlinesEnabled = !scanlinesEnabled;
          amigaDemo3D.setScanlines(scanlinesEnabled);
          updateToolbarLabels();
        } else if (event.shiftKey && event.code === 'KeyV') {
          audio.handleEvents([{ type: 'goal', player: 1, timeBonus: 0 }]);
          openVictory3D(
            sim.snapshot.players[0]?.score ?? 0,
            sim.snapshot.players[1]?.score,
          );
        }
        return;
      }
      if (screenMode === 'victory') {
        const action = victory3D.handleKey(event.code, event.key);
        if (action === 'saveScore') {
          const p1Score = sim.snapshot.players[0]?.score ?? 0;
          const p2Score = sim.snapshot.players[1]?.score ?? 0;
          const updated = recordHighScore(
            window.localStorage,
            victory3D.initials,
            Math.max(p1Score, p2Score),
            currentCourse,
          );
          attract3D.setHighScores(updated);
          victory3D.markSaved();
        } else if (action === 'replay') {
          void startGameFrom3DMenu(1, twoPlayers);
        } else if (action === 'attract') {
          enterAttractMode();
        }
        return;
      }
      if (event.shiftKey && event.code === 'KeyV') {
        audio.handleEvents([{ type: 'goal', player: 1, timeBonus: 0 }]);
        openVictory3D(
          sim.snapshot.players[0]?.score ?? 0,
          sim.snapshot.players[1]?.score,
        );
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
      }
      if (event.code === 'Space' && sim.snapshot.phase === 'opening') {
        sim.skipOpening();
      } else if (
        event.code === 'Space' &&
        sim.snapshot.phase === 'finished' &&
        (activeHamsterballCourse !== null || currentCourse < 6) &&
        !autoAdvancing
      ) {
        autoAdvanceTimer = 0;
      } else if (event.code === 'KeyC') {
        cycleGameplayCamera();
      } else if (event.code === 'Equal' || event.code === 'NumpadAdd') {
        fov = clampPracticeFov(fov - practiceLens.step);
        view.camera.setFov(fov);
      } else if (event.code === 'Minus' || event.code === 'NumpadSubtract') {
        fov = clampPracticeFov(fov + practiceLens.step);
        view.camera.setFov(fov);
      } else if (event.code === 'KeyR') {
        victoryShownForRun = false;
        autoAdvanceTimer = -1;
        sim.reset();
        if (activeHamsterballCourse !== null) {
          hamsterballAudio.playTheme(
            getHamsterballCourse(activeHamsterballCourse)?.musicIndex ??
              activeHamsterballCourse,
          );
        } else {
          audio.playLevelTheme(currentCourse);
        }
      } else if (event.code === 'KeyM') {
        audioMuted = !audioMuted;
        audio.setMuted(audioMuted);
        hamsterballAudio.setMuted(audioMuted);
        updateToolbarLabels();
      } else if (event.code === 'KeyS') {
        scanlinesEnabled = !scanlinesEnabled;
        amigaDemo3D.setScanlines(scanlinesEnabled);
        updateToolbarLabels();
      } else if (event.code === 'KeyQ') {
        enterAttractMode();
      } else if (event.code === 'KeyT') {
        timerFrozen = !timerFrozen;
        sim.setTimerFrozen(timerFrozen);
        updateToolbarLabels();
        updateHud();
      }
    },
    { signal },
  );

  window.addEventListener(
    'keyup',
    (event) => {
      heldKeys.delete(event.code);
    },
    { signal },
  );

  window.addEventListener(
    'blur',
    () => {
      heldKeys.clear();
      resetTouchTrackball(touchState);
      clearTouchBoostButtons();
    },
    { signal },
  );

  const parseCourseValue = (raw: string): RemasterCourseIndex =>
    raw === '6'
      ? 6
      : raw === '5'
        ? 5
        : raw === '4'
          ? 4
          : raw === '3'
            ? 3
            : raw === '2'
              ? 2
              : 1;

  levelSelect.addEventListener(
    'change',
    () => {
      unlockAudio();
      const val = levelSelect.value;
      if (val.startsWith('hb-')) {
        const idx = Number.parseInt(val.slice(3), 10);
        if (Number.isFinite(idx)) {
          void loadHamsterballLevel(idx, twoPlayers);
        }
        return;
      }
      const target = parseCourseValue(val);
      if (screenMode !== 'playing' || activeHamsterballCourse !== null) {
        void startGameFrom3DMenu(target, twoPlayers);
      } else if (target !== currentCourse) {
        void loadLevel(target);
      }
    },
    { signal },
  );

  // Both selectors use the same catalog so newly added courses stay reachable.
  const hbOptions = document.querySelector<HTMLOptGroupElement>(
    '#chachaball-course-options',
  );
  if (hbOptions) {
    hbOptions.replaceChildren();
    for (const course of HAMSTERBALL_MENU_COURSES) {
      const option = document.createElement('option');
      option.value = `hb-${course.index}`;
      option.textContent = `CB ${getHamsterballCourseNumber(course.index)} · ${course.name}${course.preview ? ' — aperçu en cours' : ''}`;
      hbOptions.append(option);
    }
  }

  updateHbProgressUi();

  // Populate separate Hamsterball Attract Mode menu
  if (hbCourseList) {
    hbCourseList.innerHTML = '';
    for (const hbCourse of HAMSTERBALL_MENU_COURSES) {
      const row = document.createElement('div');
      row.className = 'hb-course-row';
      row.dataset.hbCourse = String(hbCourse.index);
      const info = document.createElement('div');
      info.className = 'hb-course-info';
      const title = document.createElement('span');
      title.className = 'hb-course-name';
      title.textContent = `Level ${getHamsterballCourseNumber(hbCourse.index)} · ${hbCourse.name}${hbCourse.preview ? ' — aperçu en cours' : ''}`;
      const meta = document.createElement('span');
      meta.className = 'hb-course-meta';
      meta.textContent = `${hbCourse.timerSeconds}s · Par ${hbCourse.parSeconds}s`;
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'hb-course-actions';
      const btn1 = document.createElement('button');
      btn1.type = 'button';
      btn1.className = 'hb-play-btn';
      btn1.textContent = '1P';
      btn1.addEventListener(
        'click',
        () => {
          void loadHamsterballLevel(hbCourse.index, false);
        },
        { signal },
      );
      const btn2 = document.createElement('button');
      btn2.type = 'button';
      btn2.className = 'hb-play-btn p2';
      btn2.textContent = '2P';
      btn2.addEventListener(
        'click',
        () => {
          void loadHamsterballLevel(hbCourse.index, true);
        },
        { signal },
      );
      actions.append(btn1, btn2);
      row.append(info, actions);
      hbCourseList.append(row);
    }
  }
  updateHbProgressUi();
  for (const { index, button } of hbArenaButtons)
    button?.addEventListener(
      'click',
      () => {
        const arena = getHamsterballCourse(index)!;
        if (hamsterballArenaIsUnlocked(hbProgress, arena))
          void loadHamsterballLevel(index, true);
      },
      { signal },
    );
  hbDifficulty?.addEventListener(
    'change',
    () => {
      const difficulty = hbDifficulty.value;
      if (
        difficulty !== 'pipsqueak' &&
        difficulty !== 'normal' &&
        difficulty !== 'frenzied'
      )
        return;
      hbProgress = { ...hbProgress, difficulty };
      saveHamsterballProgress(window.localStorage, hbProgress);
      updateHbProgressUi();
    },
    { signal },
  );
  btnHbMenu?.addEventListener(
    'click',
    () => {
      unlockAudio();
      setHbModalOpen(Boolean(hbModal?.hidden));
    },
    { signal },
  );
  btnHbClose?.addEventListener(
    'click',
    () => {
      setHbModalOpen(false);
    },
    { signal },
  );

  btnCamera.addEventListener(
    'click',
    () => {
      unlockAudio();
      cycleGameplayCamera();
    },
    { signal },
  );

  btnPlayers.addEventListener(
    'click',
    () => {
      unlockAudio();
      twoPlayers = !twoPlayers;
      void rebuildSession();
    },
    { signal },
  );

  p1ControlSelect.addEventListener(
    'change',
    () => {
      controls = resolveRemasterControls(
        controls,
        1,
        parseRemasterControlMode(p1ControlSelect.value),
      );
      updateToolbarLabels();
    },
    { signal },
  );

  p2ControlSelect.addEventListener(
    'change',
    () => {
      controls = resolveRemasterControls(
        controls,
        2,
        parseRemasterControlMode(p2ControlSelect.value),
      );
      updateToolbarLabels();
    },
    { signal },
  );

  btnTimer.addEventListener(
    'click',
    () => {
      timerFrozen = !timerFrozen;
      sim.setTimerFrozen(timerFrozen);
      updateToolbarLabels();
      updateHud();
    },
    { signal },
  );

  btnScanlines.addEventListener(
    'click',
    () => {
      scanlinesEnabled = !scanlinesEnabled;
      amigaDemo3D.setScanlines(scanlinesEnabled);
      updateToolbarLabels();
    },
    { signal },
  );

  btnReset.addEventListener(
    'click',
    () => {
      unlockAudio();
      sim.reset();
      if (activeHamsterballCourse !== null) {
        hamsterballAudio.playTheme(
          getHamsterballCourse(activeHamsterballCourse)?.musicIndex ??
            activeHamsterballCourse,
        );
      } else {
        audio.playLevelTheme();
      }
    },
    { signal },
  );

  btnAudio.addEventListener(
    'click',
    () => {
      unlockAudio();
      audioMuted = !audioMuted;
      audio.setMuted(audioMuted);
      hamsterballAudio.setMuted(audioMuted);
      updateToolbarLabels();
    },
    { signal },
  );

  function syncMix() {
    unlockAudio();
    const musicMix = (Number(mixMusic.value) / 100) * 0.85;
    const sfxMix = (Number(mixSfx.value) / 100) * 1.75;
    audio.setMix(musicMix, sfxMix);
    hamsterballAudio.setMix(musicMix, sfxMix);
  }
  mixMusic.addEventListener('input', syncMix, { signal });
  mixSfx.addEventListener('input', syncMix, { signal });
  agilitySlider?.addEventListener(
    'input',
    () => {
      agilityFactor = Number(agilitySlider.value) / 100;
      if (agilityValEl) {
        agilityValEl.textContent = `${agilityFactor.toFixed(2)}×`;
      }
    },
    { signal },
  );

  vgmFile.addEventListener(
    'change',
    async () => {
      const file = vgmFile.files?.[0];
      if (!file) return;
      await audio.unlock();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = audio.loadVgm(bytes);
      statusEl.textContent = `VGM (${parsed.commands.length} ops)`;
    },
    { signal },
  );

  for (const btn of touchBoostButtons) {
    btn.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        event.stopPropagation();
        isTouchDevice = true;
        unlockAudio();
        try {
          btn.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors on synthetic events.
        }
        activeBoostPointers.add(event.pointerId);
        setTouchButtonBoost(touchState, true);
        btn.classList.add('boost-active');
      },
      { signal },
    );
    const releaseBoost = (event: PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();
      activeBoostPointers.delete(event.pointerId);
      btn.classList.remove('boost-active');
      setTouchButtonBoost(touchState, activeBoostPointers.size > 0);
    };
    btn.addEventListener('pointerup', releaseBoost, { signal });
    btn.addEventListener('pointercancel', releaseBoost, { signal });
    btn.addEventListener(
      'lostpointercapture',
      (event) => {
        activeBoostPointers.delete(event.pointerId);
        btn.classList.remove('boost-active');
        setTouchButtonBoost(touchState, activeBoostPointers.size > 0);
      },
      { signal },
    );
  }

  btnToolbarToggle?.addEventListener(
    'click',
    () => {
      setDrawerOpen(!toolbarEl.classList.contains('drawer-open'));
    },
    { signal },
  );
  btnMobileAttract?.addEventListener(
    'click',
    () => {
      enterAttractMode();
    },
    { signal },
  );
  btnMobileCamera?.addEventListener(
    'click',
    () => {
      unlockAudio();
      cycleGameplayCamera();
    },
    { signal },
  );
  btnMobileReset?.addEventListener(
    'click',
    () => {
      unlockAudio();
      victoryShownForRun = false;
      autoAdvanceTimer = -1;
      sim.reset();
      audio.playLevelTheme(currentCourse);
    },
    { signal },
  );

  btnMobileSaveScore?.addEventListener(
    'click',
    () => {
      const p1Score = sim.snapshot.players[0]?.score ?? 0;
      const p2Score = sim.snapshot.players[1]?.score ?? 0;
      const raw = mobileInitialsInput?.value ?? victory3D.initials;
      const updated = recordHighScore(
        window.localStorage,
        raw,
        Math.max(p1Score, p2Score),
        currentCourse,
      );
      attract3D.setHighScores(updated);
      victory3D.markSaved();
      mobileScoreSaved = true;
      updateHud();
    },
    { signal },
  );

  const handleViewportResize = () => {
    engine.resize();
  };
  window.addEventListener('resize', handleViewportResize, { signal });
  window.addEventListener('orientationchange', handleViewportResize, {
    signal,
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    controller.abort();
    audio.dispose();
    hamsterballAudio.dispose();
    physics.dispose();
    view.dispose();
    attract3D.dispose();
    amigaDemo3D.dispose();
    victory3D.dispose();
    engine.dispose();
  }

  window.addEventListener('beforeunload', dispose, { once: true });
  if (import.meta.hot) import.meta.hot.dispose(dispose);

  const initialSelected = parseCourseValue(levelSelect.value);
  updateToolbarLabels();
  engine.resize();
  rafId = requestAnimationFrame(tick);
  if (initialSelected !== currentCourse) {
    void startGameFrom3DMenu(initialSelected, twoPlayers);
  }
}

bootRemaster().catch((error) => {
  console.error('Remaster boot failed:', error);
  const status = document.querySelector<HTMLElement>('#hud-status');
  if (status) status.textContent = `ERR: ${String(error)}`;
});
