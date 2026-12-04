import { createExpertMechanisms } from './createExpertMechanisms';
import { createNeonMechanisms } from './createNeonMechanisms';
import {
  writeUpVacuumShake,
  collectUpVacuums,
  initialUpVacuum,
  upVacuumCanCapture,
  captureUpVacuum,
  stepUpVacuum,
  upVacuumLaunchVelocity,
  UP_VACUUM_EXIT_RADIUS,
} from './hamsterballUpVacuum';
import {
  initialSpeedCylinder,
  touchSpeedCylinder,
  stepSpeedCylinder,
  speedCylinderAxis,
  speedCylinderLaunchVelocity,
  speedCylinderFirstDisplacement,
  speedCylinderCrossbars,
  speedCylinderCrossesBar,
  speedCylinderHandoffPosition,
} from './hamsterballSpeedCylinder';
import {
  initialHamsterballTimeBonus,
  awardHamsterballTimeBonus,
  stepHamsterballTimeBonus,
  UP_TIME_BUTTON_OFFSET,
} from './hamsterballTimeButton';
import {
  initialUpLifter,
  stepUpLifter,
  upLifterPassengerDelta,
  crossesUpLifterLimit,
  upLifterSound,
} from './hamsterballUpLifter';
import {
  HAMSTERBALL_RESPAWN_SECONDS,
  stepHamsterballRespawnScale,
} from './hamsterballRespawn';
import {
  parseTowerTrigger,
  collectHamsterballSafeGroups,
  towerActionPoints,
} from './hamsterballTowerTriggers';
import {
  initialTowerChomper,
  biteTowerChomper,
  stepTowerChomper,
  towerChomperPose,
} from './hamsterballTowerChomper';
import {
  initialTowerMace,
  activateTowerMace,
  stepTowerMace,
  towerMaceDeadly,
  towerMaceStrikePoint,
  initialTowerDrawbridge,
  triggerTowerDrawbridge,
  stepTowerDrawbridge,
  towerDrawbridgeAngle,
  initialTowerTrapdoor,
  touchTowerTrapdoor,
  stepTowerTrapdoor,
  stepTowerWindmill,
  towerPropLocal,
} from './hamsterballTowerMechanisms';
import {
  initialTowerCatapult,
  armTowerCatapult,
  stepTowerCatapult,
  carryTowerCatapultMarble,
  towerCatapultLaunchVelocity,
} from './hamsterballTowerCatapult';
import { createHamsterballTar } from './hamsterballTar';
import {
  arenaSpinnyPose,
  stepArenaLift,
  type ArenaLiftState,
  createHamsterballArenaState,
  stepHamsterballArena,
} from './hamsterballArena';
import { hamsterballScoreMultiplier } from './hamsterballProgress';
import {
  resolveBridgeSupport,
  nativeBridgePose,
  nativeBridgeSounds,
} from './hamsterballBridge';
import {
  SECRET_UNLOCK_TILE_LIFT,
  createLevel3Actors,
  hamsterballSoundGain,
  tipperPoseAt,
  touchesLevel3Prop,
  swirlStep,
  type HamsterballNativeProp,
} from './hamsterballLevel3';
import {
  crossesHamsterballDeathSurface,
  firstHamsterballSurfaceCrossing,
  hamsterballAirTime,
} from './hamsterballFall';
import { HAMSTERBALL_OPENING_SECONDS } from './hamsterballCamera';
import { REMASTER_PHYSICS } from '../engine/physicsConstants';
import {
  HAMSTERBALL_TICK_SECONDS,
  cascadeBumperVelocity,
  badBallSteering,
  touchesMousetrap,
  MOUSETRAP_FLIGHT_TICKS,
  type HamsterballEnemyPhysics,
} from './hamsterballMechanics';
import type {
  MarbleLifeState,
  PlayerInput,
  RemasterEvent,
  RemasterPhase,
  RemasterPhysicsBackend,
  RemasterPlayerState,
  RemasterSnapshot,
  createRemasterSimulation,
} from '../engine/remasterSimulation';
import type { Vec3 } from '../levels/remasterLevel';
import type { HamsterballCourseMeta } from './hamsterballCatalog';
import {
  findNearestSafeSpot,
  type MeshWorldBounds,
  type ParsedMeshWorld,
} from './parseMeshWorld';

export type RemasterSimulationLike = ReturnType<
  typeof createRemasterSimulation
>;

interface MutableHamsterPlayer {
  readonly id: 1 | 2;
  life: MarbleLifeState;
  stateTimer: number;
  respawnScale: number;
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  lastSafe: Vec3;
  safeGroup: string;
  jumpCooldownUpdates: number;
  readonly completedActions: Set<number>;
  score: number;
  remainingTime: number;
  maxDistFromStart: number;
  airPeakY: number;
  crossedFallLimit: boolean;
  airPhysicsSeconds: number;
  dizzySeconds: number;
  sinkStartY: number;
  readonly suctionShake: { x: number; y: number; z: number };
  inertiaCap: number;
  collisionRadius: number;
  noControl: number;
  noDizzy: number;
  swirlRelease: number;
  swirlReleaseSpeed: number;
  glueContact: boolean;
  wasGrounded: boolean;
  bounceCooldown: number;
  scoreAward: { points: number; timer: number } | undefined;
}

const OPENING_DURATION = HAMSTERBALL_OPENING_SECONDS;
const FALL_RESPAWN_DELAY = 0.85;
const ARENA_RESPAWN_DURATION = 0.55;

function isInsideBounds(pos: Vec3, b: MeshWorldBounds, padY = 1.2): boolean {
  return (
    pos.x >= b.minX + (b.maxX - b.minX) * 0.2 &&
    pos.x <= b.maxX - (b.maxX - b.minX) * 0.2 &&
    pos.z >= b.minZ + (b.maxZ - b.minZ) * 0.2 &&
    pos.z <= b.maxZ - (b.maxZ - b.minZ) * 0.2 &&
    pos.y >= b.minY - padY &&
    pos.y <= b.maxY + padY
  );
}

/**
 * Pure fixed-step simulation for Hamsterball `.MESHWORLD` courses implementing
 * the exact `RemasterSimulation` contract so HUD, audio, cameras, controls,
 * and mobile touch work seamlessly alongside Marble Madness courses.
 */
export function createHamsterballSimulation(
  world: ParsedMeshWorld,
  course: HamsterballCourseMeta,
  physics: RemasterPhysicsBackend & Partial<HamsterballEnemyPhysics>,
  twoPlayers: boolean,
  initialScores: readonly [number, number] = [0, 0],
  random: () => number = Math.random,
  movingProps: readonly HamsterballNativeProp[] = [],
  carryTimes: readonly [number, number] = [0, 0],
): RemasterSimulationLike {
  const safeGroups = collectHamsterballSafeGroups(world.markers);
  const towerContacts =
    course.index === 5 || course.index === 7 || course.index === 8
      ? world.batches.flatMap((batch, index) => {
          const trigger = parseTowerTrigger(batch.name);
          return trigger
            ? [
                {
                  index,
                  trigger,
                  mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
                },
              ]
            : [];
        })
      : [];
  const bridgeDecks = movingProps.flatMap((prop, index) => {
    if (prop.motion !== 'drawbridge' && prop.motion !== 'towerDrawbridge')
      return [];
    const indices = prop.world.batches
      .filter((b) =>
        prop.motion === 'towerDrawbridge'
          ? b.indices.length === 6 && !b.noCollide
          : b.name.startsWith('N:BRIDGE'),
      )
      .flatMap((b) => [...b.indices]);
    const coordinate = (axis: number) =>
      indices.map((i) => prop.world.positions[i * 3 + axis]!);
    return [
      {
        prop,
        index,
        bounds: {
          minX: Math.min(...coordinate(0)),
          maxX: Math.max(...coordinate(0)),
          minZ: Math.min(...coordinate(2)),
          maxZ: Math.max(...coordinate(2)),
          top: Math.max(...coordinate(1)),
        },
      },
    ];
  });
  const propAngles = movingProps.map(() => 0);
  const propHeights = movingProps.map(() => 0);
  const neon =
    course.index === 7 || course.index === 104
      ? createNeonMechanisms(world, movingProps, random, course.index === 104)
      : undefined;
  const expert =
    course.index === 8 || course.index === 105
      ? createExpertMechanisms(
          world,
          movingProps,
          random,
          course.difficulty === 'frenzied',
          course.index === 105,
        )
      : undefined;
  const upLifters = movingProps.flatMap((prop, index) =>
    prop.motion === 'upLifter'
      ? [
          {
            prop,
            index,
            state: initialUpLifter(prop.lifterTravelSource ?? 150),
          },
        ]
      : [],
  );
  const timeButtons = movingProps.flatMap((prop, index) =>
    prop.motion === 'upTimeButton'
      ? [
          {
            prop,
            index,
            pressed: false,
            top: {
              ...prop.world,
              batches: prop.world.batches.filter((b) =>
                b.name.startsWith('N:EXTRATIME'),
              ),
            },
          },
        ]
      : [],
  );
  const timeBonuses = [
    initialHamsterballTimeBonus(),
    initialHamsterballTimeBonus(),
  ];
  const cylinders = movingProps.flatMap((prop, index) =>
    prop.motion === 'upSpeedCylinder'
      ? [
          {
            prop,
            index,
            state: initialSpeedCylinder(),
            heading: prop.cylinderHeadingDegrees ?? 360,
            crossbars: speedCylinderCrossbars(
              world,
              prop.origin,
              prop.cylinderHeadingDegrees ?? 360,
            ),
            contact: {
              ...prop.world,
              batches: prop.world.batches.filter((b) =>
                b.name.startsWith('N:SPEEDCYLINDER'),
              ),
            },
          },
        ]
      : [],
  );
  const vacuums = collectUpVacuums(world.markers).map((config) => ({
    config,
    state: initialUpVacuum(),
  }));
  const vacuumPopouts = world.batches
    .filter((b) => b.name === 'E:VACPOPOUT')
    .map((b) => ({ ...world, batches: [{ ...b, noCollide: false }] }));
  const cylinderRolling = [false, false];
  const inertiaTriggers = world.batches.flatMap((batch) =>
    batch.name === 'E:HELPINERTIA' || batch.name === 'E:UNHELPINERTIA'
      ? [
          {
            cap: batch.name === 'E:HELPINERTIA' ? 2.5 : 5,
            mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
          },
        ]
      : [],
  );
  const inertiaHits: Array<{ fraction: number; cap: number }> = [];
  const passengerPoint = { x: 0, y: 0, z: 0 };
  const towerProps = movingProps
    .map((prop, index) => ({ prop, index }))
    .filter(({ prop }) => prop.motion.startsWith('tower'));
  const isArena = course.kind === 'arena';
  const maces = movingProps
    .map((prop, index) => ({ prop, index }))
    .filter(({ prop }) => prop.motion === 'towerMace')
    .map(({ prop, index }, ordinal) => {
      const staggered = isArena
        ? ordinal === 1
        : prop.origin.z ===
          world.markers.find((m) => m.name === 'MACE01')?.position.z;
      const breaker = prop.world.markers.find(
        (m) => m.name === 'BREAKER',
      )?.position;
      return {
        prop,
        index,
        strikePoint: breaker
          ? towerMaceStrikePoint(prop.origin, prop.yaw ?? 0, breaker)
          : undefined,
        staggered,
        state: initialTowerMace(staggered, isArena),
      };
    });
  const maceImpacts = new Set<number>();
  const maceTrigger = {
    ...world,
    batches: world.batches
      .filter((b) => b.name === 'E:MACETRIGGER')
      .map((b) => ({ ...b, noCollide: false })),
  };
  const chomperOrigin = world.markers.find(
    (m) => m.name.toUpperCase() === 'CHOMPER',
  )?.position;
  let chomper = initialTowerChomper();
  const biteTrigger = {
    ...world,
    batches: world.batches
      .filter((b) => b.name.toUpperCase() === 'E:BITE')
      .map((b) => ({ ...b, noCollide: false })),
  };
  let towerBridge = initialTowerDrawbridge();
  let towerTrapdoor = initialTowerTrapdoor();
  const windmillInitial = movingProps.map((p) =>
    p.motion === 'towerWindmill' ? Math.floor(random() * 360) : 0,
  );
  const windmillDegrees = [...windmillInitial];
  const sesame = {
    ...world,
    batches: world.batches
      .filter((b) => b.name.toUpperCase() === 'E:OPENSESAME')
      .map((b) => ({ ...b, noCollide: false })),
  };

  const catapults = movingProps.flatMap((prop, index) =>
    prop.motion !== 'towerCatapult'
      ? []
      : [
          {
            prop,
            index,
            state: initialTowerCatapult(),
            carrier: undefined as 0 | 1 | undefined,
            trigger: {
              ...prop.world,
              // Trigger triangles participate in this contact query only.
              batches: prop.world.batches
                .filter((b) => b.name.toUpperCase() === 'E:CATAPULTBOTTOM')
                .map((b) => ({ ...b, noCollide: false })),
            },
          },
        ],
  );
  const bridgeSupported = [-1, -1];
  let arena = createHamsterballArenaState(course.timerSeconds);
  const arenaLiftHomes = world.markers
    .filter((m) => m.name === 'PLATFORM')
    .map((m) => m.position);
  const arenaFloor =
    world.markers.find((m) => m.name === 'CAMERALOOKAT')?.position.y ?? 0;
  const arenaLifts: { home: Vec3; state: ArenaLiftState; player: 1 | 2 }[] = [];
  const openingDuration = isArena ? 3 : OPENING_DURATION;
  let phase: RemasterPhase = 'opening';
  let openingElapsed = 0;
  let playElapsed = 0;
  let neonElapsed = 0;

  function advanceNeon(dt: number, events: RemasterEvent[]): void {
    if (!neon && !expert) return;
    const before = Math.floor(neonElapsed / HAMSTERBALL_TICK_SECONDS + 1e-7);
    neonElapsed += dt;
    const after = Math.floor(neonElapsed / HAMSTERBALL_TICK_SECONDS + 1e-7);
    for (let n = before; n < after; n++) {
      neon?.tick(players, physics, events);
      expert?.tick(players, physics, events, phase === 'playing');
    }
  }
  let remainingTime = course.timerSeconds;
  let timerFrozen = false;
  let lastCountdownSec = -1;
  let goalOwner: 1 | 2 | undefined;

  const spawnOf = (idx: 0 | 1): Vec3 => {
    const raw = twoPlayers ? world.spawn2P[idx] : world.spawn1P;
    return { x: raw.x, y: raw.y + 0.35, z: raw.z };
  };

  const makePlayer = (idx: 0 | 1): MutableHamsterPlayer => {
    const s = spawnOf(idx);
    return {
      id: (idx + 1) as 1 | 2,
      life: 'active',
      stateTimer: 0,
      respawnScale: 1,
      position: { ...s },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      lastSafe: { ...s },
      safeGroup: '',
      jumpCooldownUpdates: 0,
      completedActions: new Set<number>(),
      score: initialScores[idx] ?? 0,
      remainingTime: course.timerSeconds + (isArena ? 0 : carryTimes[idx]),
      maxDistFromStart: 0,
      airPeakY: s.y,
      crossedFallLimit: false,
      airPhysicsSeconds: 0,
      dizzySeconds: 0,
      sinkStartY: 0,
      suctionShake: { x: 0, y: 0, z: 0 },
      inertiaCap: 5,
      collisionRadius: REMASTER_PHYSICS.marbleRadius,
      noControl: 0,
      noDizzy: 0,
      swirlRelease: 0,
      swirlReleaseSpeed: 0,
      glueContact: false,
      wasGrounded: true,
      bounceCooldown: 0,
      scoreAward: undefined,
    };
  };

  const players: MutableHamsterPlayer[] = twoPlayers
    ? [makePlayer(0), makePlayer(1)]
    : [makePlayer(0)];

  const actors = createLevel3Actors(world, random);
  const tar = [createHamsterballTar(random), createHamsterballTar(random)];
  let actorPoses = actors.snapshot();
  const tipperStarts = movingProps.map(() => -1);
  const secretFade = movingProps.map(() => 0);
  let secretAnnounced = false;
  let secretUnlocked = course.secretAlreadyUnlocked ?? false,
    secretMessage = 0;

  const badBalls = world.badBalls.map((spec, idx) => ({
    id: `hb-badball-${idx}`,
    home: { ...spec.home },
    pos: { ...spec.home },
    chaseRadius: spec.chaseRadius,
    homeRadius: spec.homeRadius,
    hitCooldown: 0,
    angle: 0,
  }));
  const bumpers = [
    ...new Set(
      world.batches
        .filter((b) => b.name.startsWith('N:BUMPER'))
        .map((b) => b.name),
    ),
  ].map((name) => ({
    name,
    mesh: {
      positions: world.positions,
      batches: world.batches.filter((b) => b.name === name),
    },
  }));
  const bumperContacts = players.map(() => new Set<string>());
  const bumperFlashes: Record<string, number> = Object.fromEntries(
    bumpers.map((b) => [b.name, 0]),
  );
  const mousetrapCooldowns = world.mousetraps.map(() => 0);
  const contactTriggers = world.batches
    .filter((b) => b.kind === 'nodizzy' || b.name.toUpperCase() === 'N:TARPIT')
    .map((batch) => ({
      kind: batch.kind,
      time:
        Number(/<TIME>([0-9]+)<\/TIME>/i.exec(batch.name)?.[1] ?? 0) *
        HAMSTERBALL_TICK_SECONDS,
      mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
    }));
  const tarSurface = world.batches.find((b) =>
    b.name.toUpperCase().startsWith('TARRY'),
  );
  const tarSurfaceY = tarSurface?.indices.length
    ? world.positions[tarSurface.indices[0]! * 3 + 1]
    : undefined;
  const pipeAudioTimers = players.map(() => [0, 0, 0]);
  const pipeTriggers = world.batches.flatMap((batch) => {
    const name = batch.name
      .trim()
      .toUpperCase()
      .replace(/^[EN]:/, '');
    const index = ['DROPIN', 'PIPEBONK', 'POPOUT'].indexOf(name);
    return index < 0
      ? []
      : [
          {
            index,
            mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
          },
        ];
  });

  function syncSpawns() {
    for (let i = 0; i < players.length; i++) {
      const idx = i as 0 | 1;
      const p = players[idx]!;
      const s = spawnOf(idx);
      p.life = 'active';
      p.suctionShake.x = p.suctionShake.y = p.suctionShake.z = 0;
      p.inertiaCap = 5;
      physics.setHamsterballInertia?.(idx, 5);
      p.collisionRadius = REMASTER_PHYSICS.marbleRadius;
      physics.setHamsterballMarbleSmall?.(idx, false);
      tar[idx]!.reset();
      p.stateTimer = 0;
      p.respawnScale = 1;
      p.position = { ...s };
      p.velocity = { x: 0, y: 0, z: 0 };
      p.grounded = true;
      p.lastSafe = { ...s };
      p.safeGroup = '';
      p.jumpCooldownUpdates = 0;
      p.completedActions.clear();
      p.remainingTime = course.timerSeconds + (isArena ? 0 : carryTimes[idx]);
      if (isArena) p.score = 0;
      p.maxDistFromStart = 0;
      p.airPeakY = s.y;
      p.crossedFallLimit = false;
      p.airPhysicsSeconds = 0;
      p.dizzySeconds = 0;
      p.wasGrounded = true;
      p.bounceCooldown = 0;
      p.scoreAward = undefined;
      physics.teleportMarble(idx, s);
      physics.setMarbleKinematic(idx, true);
    }
    for (const bb of badBalls) {
      bb.pos = { ...bb.home };
      bb.hitCooldown = 0;
      bb.angle = 0;
    }
    mousetrapCooldowns.fill(0);
    maceImpacts.clear();
    physics.resetBadBalls?.();
    physics.resetHamsterballProps?.();
    propHeights.fill(0);
    neon?.reset();
    expert?.reset();
    for (const vacuum of vacuums) vacuum.state = initialUpVacuum();
    cylinderRolling.fill(false);
    for (const cylinder of cylinders) {
      cylinder.state = initialSpeedCylinder();
      propAngles[cylinder.index] = 0;
      physics.setHamsterballPropAngle?.(cylinder.index, 0);
    }
    for (const bonus of timeBonuses)
      Object.assign(bonus, initialHamsterballTimeBonus());
    for (const button of timeButtons) {
      button.pressed = false;
      physics.setHamsterballPropHeight?.(button.index, 0);
    }
    for (const lift of upLifters) {
      lift.state = initialUpLifter(lift.prop.lifterTravelSource ?? 150);
      physics.setHamsterballPropHeight?.(lift.index, 0);
    }
    for (const mace of maces)
      mace.state = initialTowerMace(mace.staggered, isArena);
    chomper = initialTowerChomper();
    towerBridge = initialTowerDrawbridge();
    towerTrapdoor = initialTowerTrapdoor();
    windmillDegrees.splice(0, windmillDegrees.length, ...windmillInitial);
    for (const { prop, index } of towerProps) {
      propAngles[index] =
        prop.motion === 'towerDrawbridge' || prop.motion === 'towerMace'
          ? prop.motion === 'towerMace'
            ? ((90 - maces.find((m) => m.index === index)!.state.progress) *
                Math.PI) /
              180
            : Math.PI / 2
          : prop.motion === 'towerWindmill'
            ? (windmillDegrees[index]! * Math.PI) / 180
            : 0;
      physics.setHamsterballPropAngle?.(index, propAngles[index]!);
    }
    actors.reset();
    actorPoses = actors.snapshot();
    tipperStarts.fill(-1);
    secretFade.fill(0);
    secretMessage = 0;
    for (const p of players) {
      p.noControl = 0;
      p.noDizzy = 0;
      p.swirlRelease = 0;
      p.glueContact = false;
    }
    for (const timers of pipeAudioTimers) timers.fill(0);
  }
  syncSpawns();

  function buildSnapshot(events: RemasterEvent[]): RemasterSnapshot {
    neon?.heights(propHeights);
    const playerSnaps: RemasterPlayerState[] = players.map((p, index) => ({
      id: p.id,
      life: p.life,
      position: { ...p.position },
      velocity: { ...p.velocity },
      grounded: p.grounded,
      surface: 'stone',
      score: p.score,
      remainingTime: Math.max(0, p.remainingTime),
      stateTimer: p.stateTimer,
      catchUpTimer: 0,
      timeBonusTimer: timeBonuses[index]!.notice * HAMSTERBALL_TICK_SECONDS,
      dizzyTimer: p.dizzySeconds,
      hamsterballRespawnScale: p.respawnScale,
      hamsterballSticky: p.glueContact || p.life === 'melting',
      hamsterballTarPatches: tar[index]!.patches.map((patch) => ({
        normal: { ...patch.normal },
      })),
      hamsterballShellRotation: { ...tar[index]!.rotation },
      ...(vacuums.length
        ? { hamsterballSuctionShake: { ...p.suctionShake } }
        : {}),
      hamsterballTarMarks: tar[index]!.marks.map((mark) => ({
        position: { ...mark.position },
        size: mark.size,
        sink: mark.sink,
      })),
      scoreAward: p.scoreAward ? { ...p.scoreAward } : undefined,
      lastSafe: { ...p.lastSafe },
      maxProgress: p.maxDistFromStart,
      pipeHidden: p.life === 'suctioned',
      wormSwallowed: false,
      suctionVacuumIndex: (() => {
        const i = vacuums.findIndex((v) => v.state.player === index);
        return i < 0 ? undefined : i;
      })(),
    }));
    return {
      phase,
      openingProgress:
        phase === 'opening' ? Math.min(1, openingElapsed / openingDuration) : 1,
      startLiftPhase: undefined,
      bridgePhase: playElapsed,
      hamsterballActors: actorPoses,
      ...(neon ? { hamsterballNeon: neon.snapshot() } : {}),
      ...(expert ? { hamsterballExpert: expert.snapshot() } : {}),
      ...(chomperOrigin
        ? { hamsterballChomper: towerChomperPose(chomper) }
        : {}),
      ...(upLifters.length || timeButtons.length || neon
        ? { hamsterballPropHeights: [...propHeights] }
        : {}),
      ...(towerProps.length || cylinders.length
        ? { hamsterballPropAngles: [...propAngles] }
        : {}),
      ...(bumpers.length
        ? { hamsterballBumperFlashes: { ...bumperFlashes } }
        : {}),
      ...(isArena
        ? {
            hamsterballArenaLifts: arenaLifts.map((lift) => ({
              x: lift.home.x,
              y: lift.state.height,
              z: lift.home.z,
              player: lift.state.released ? undefined : lift.player,
            })),
          }
        : {}),
      hamsterballSecretOpacity: [...secretFade],
      hamsterballSecretUnlocked: secretUnlocked,
      hamsterballSecretMessageSeconds: secretMessage,
      hamsterballAmbient: {
        wheel: Math.max(
          0,
          ...movingProps
            .filter((prop) => prop.motion === 'waterwheel')
            .map((prop) =>
              hamsterballSoundGain(
                prop.origin,
                players.map((p) => p.position),
              ),
            ),
        ),
        glue: players.some((p) => p.glueContact || p.life === 'melting')
          ? 1
          : 0,
      },
      remainingTime: Math.max(0, remainingTime),
      twoPlayers,
      players: playerSnaps,
      enemies: badBalls.map((bb) => ({
        id: bb.id,
        kind: 'blackMarble' as const,
        position: { ...bb.pos },
      })),
      worms: [],
      amoebas: [],
      waveProfile: undefined,
      level4: undefined,
      level5Actors: [],
      bridgeStep: 0,
      goalOwner,
      ...(mousetrapCooldowns.length > 0
        ? { mousetrapTimers: [...mousetrapCooldowns] }
        : {}),
      ...(isArena
        ? {
            hamsterballArena: {
              suddenDeath: arena.suddenDeath,
              winner: arena.winner,
            },
          }
        : {}),
      events,
    };
  }

  return {
    reset() {
      phase = 'opening';
      arena = createHamsterballArenaState(course.timerSeconds);
      openingElapsed = 0;
      playElapsed = 0;
      neonElapsed = 0;
      bridgeSupported.fill(-1);
      propAngles.fill(0);
      for (const catapult of catapults) {
        catapult.state = initialTowerCatapult();
        catapult.carrier = undefined;
      }
      secretAnnounced = false;
      for (const contacts of bumperContacts) contacts.clear();
      for (const name of Object.keys(bumperFlashes)) bumperFlashes[name] = 0;
      arenaLifts.length = 0;
      remainingTime = course.timerSeconds;
      lastCountdownSec = -1;
      goalOwner = undefined;
      syncSpawns();
      return buildSnapshot([]);
    },

    skipOpening() {
      if (phase !== 'opening') return;
      phase = 'playing';
      physics.setBadBallsActive?.(true);
      openingElapsed = openingDuration;
      for (let i = 0; i < players.length; i++) {
        physics.setMarbleKinematic(i as 0 | 1, false);
      }
    },

    setTimerFrozen(frozen: boolean) {
      timerFrozen = frozen;
    },

    step(dt: number, inputs: readonly PlayerInput[]): RemasterSnapshot {
      const events: RemasterEvent[] = [];
      if (phase === 'finished' || phase === 'gameOver') {
        for (const p of players) {
          if (p.scoreAward) {
            p.scoreAward.timer = Math.max(0, p.scoreAward.timer - dt);
            if (p.scoreAward.timer <= 0) p.scoreAward = undefined;
          }
        }
        return buildSnapshot(events);
      }

      if (phase === 'opening') {
        // Native40e376 ->429c30 ->40fbc0 updates props during the flyover.
        advanceNeon(dt, events);
        openingElapsed += dt;
        if (openingElapsed >= openingDuration) {
          phase = 'playing';
          physics.setBadBallsActive?.(true);
          for (let i = 0; i < players.length; i++) {
            physics.setMarbleKinematic(i as 0 | 1, false);
          }
        }
        return buildSnapshot(events);
      }

      let chomperBitten = false;
      advanceNeon(dt, events);
      const previousPlayElapsed = playElapsed;
      playElapsed += dt;
      const nativeUpdates =
        Math.floor(playElapsed / HAMSTERBALL_TICK_SECONDS + 1e-7) -
        Math.floor(previousPlayElapsed / HAMSTERBALL_TICK_SECONDS + 1e-7);
      for (const name of Object.keys(bumperFlashes))
        bumperFlashes[name] = Math.max(
          0,
          bumperFlashes[name]! - nativeUpdates * 0.05,
        );
      maceImpacts.clear();
      cylinderRolling.fill(false);
      for (let n = 0; n < nativeUpdates; n++) {
        for (const vacuum of vacuums) {
          const idx = vacuum.state.player;
          if (idx === undefined) continue;
          const player = players[idx]!;
          if (player.life !== 'active' && player.life !== 'suctioned') {
            vacuum.state = initialUpVacuum();
            player.suctionShake.x =
              player.suctionShake.y =
              player.suctionShake.z =
                0;
            continue;
          }
          const center = {
            ...player.position,
            y: player.position.y + player.collisionRadius,
          };
          const pose = stepUpVacuum(vacuum.state, center, vacuum.config);
          if (vacuum.state.stage === 0 && !pose.released)
            writeUpVacuumShake(player.suctionShake, random);
          else
            player.suctionShake.x =
              player.suctionShake.y =
              player.suctionShake.z =
                0;
          if (pose.hidden) {
            player.life = 'suctioned';
            player.velocity = { x: 0, y: 0, z: 0 };
            physics.setMarbleKinematic(idx, true);
          }
          if (pose.released) {
            player.collisionRadius = UP_VACUUM_EXIT_RADIUS;
            physics.setHamsterballMarbleSmall?.(idx, true);
            player.life = 'active';
            player.noControl = 0;
            player.airPhysicsSeconds = 0;
            player.crossedFallLimit = false;
            player.dizzySeconds = 0;
            player.wasGrounded = false;
          }
          if (pose.hidden || pose.released) {
            player.position = {
              ...pose.position,
              y: pose.position.y - player.collisionRadius,
            };
            physics.setMarblePosition(idx, player.position);
          }
          if (pose.released) {
            physics.setMarbleKinematic(idx, false);
            player.velocity = upVacuumLaunchVelocity(vacuum.config);
            physics.setMarbleVelocity?.(idx, player.velocity);
          }
        }
        for (const cylinder of cylinders) {
          const launch = stepSpeedCylinder(cylinder.state);
          propAngles[cylinder.index] =
            (cylinder.state.angleDegrees * Math.PI) / 180;
          physics.setHamsterballPropAngle?.(
            cylinder.index,
            propAngles[cylinder.index]!,
          );
          for (const idx of cylinder.state.passengers) {
            const player = players[idx]!;
            if (player.life !== 'active') continue;
            cylinderRolling[idx] = true;
            tar[idx]!.roll(
              speedCylinderAxis(cylinder.heading),
              (2 * cylinder.state.speedDegrees * Math.PI) / 180,
            );
            if (launch) {
              const firstStep = speedCylinderFirstDisplacement(
                cylinder.heading,
              );
              if (
                speedCylinderCrossesBar(
                  player.position,
                  player.collisionRadius,
                  firstStep,
                  cylinder.crossbars,
                )
              ) {
                player.position = speedCylinderHandoffPosition(
                  player.position,
                  player.collisionRadius,
                  firstStep,
                  cylinder.crossbars,
                );
                physics.setMarblePosition(idx, player.position);
              }
              player.velocity = speedCylinderLaunchVelocity(cylinder.heading);
              player.noDizzy = 100 * HAMSTERBALL_TICK_SECONDS;
              physics.setMarbleVelocity?.(idx, player.velocity);
            }
          }
          if (launch) {
            cylinder.state.passengers.length = 0;
            cylinder.state.occupiedUpdates = 0;
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound: 'explode',
              gain: hamsterballSoundGain(
                cylinder.prop.origin,
                players.map((p) => p.position),
              ),
            });
          }
        }
        for (const lift of upLifters) {
          const before = lift.state,
            sound = upLifterSound(before);
          lift.state = stepUpLifter(before);
          for (let i = 0; i < players.length; i++) {
            const player = players[i]!;
            if (player.life !== 'active' && player.life !== 'falling') continue;
            passengerPoint.x = player.position.x;
            passengerPoint.y = player.position.y + player.collisionRadius;
            passengerPoint.z = player.position.z;
            const delta = upLifterPassengerDelta(
              passengerPoint,
              lift.prop.origin,
              before.offsetSource,
              lift.state.offsetSource,
            );
            if (delta !== 0) {
              player.position = {
                ...player.position,
                y: player.position.y + delta,
              };
              physics.setMarblePosition(i as 0 | 1, player.position);
            }
          }
          propHeights[lift.index] = lift.state.offsetSource * 0.025;
          physics.setHamsterballPropHeight?.(
            lift.index,
            propHeights[lift.index]!,
          );
          if (sound) {
            const soundOffset =
              sound === 'GearClank'
                ? before.offsetSource + (before.remaining % 40)
                : lift.state.offsetSource;
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound,
              gain:
                0.25 *
                hamsterballSoundGain(
                  {
                    ...lift.prop.origin,
                    y: lift.prop.origin.y + soundOffset * 0.025,
                  },
                  players.map((p) => p.position),
                ),
            });
          }
        }
        const bridgeStep = stepTowerDrawbridge(towerBridge);
        towerBridge = bridgeStep.state;
        towerTrapdoor = stepTowerTrapdoor(towerTrapdoor);
        for (const mace of maces) {
          const next = stepTowerMace(mace.state, random);
          mace.state = next.state;
          propAngles[mace.index] = ((90 - next.state.progress) * Math.PI) / 180;
          if (next.clink) {
            maceImpacts.add(mace.index);
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound: 'Clink',
              gain: hamsterballSoundGain(
                mace.prop.origin,
                players.map((p) => p.position),
              ),
            });
          }
        }
        for (const { prop, index } of towerProps) {
          let sound: 'BridgeSlam' | 'Whoosh' | undefined;
          if (prop.motion === 'towerDrawbridge') {
            propAngles[index] = towerDrawbridgeAngle(towerBridge);
            if (bridgeStep.slam) sound = 'BridgeSlam';
          }
          if (
            prop.motion === 'towerTrapdoor' ||
            prop.motion === 'towerTrapdoorReverse'
          )
            propAngles[index] =
              ((towerTrapdoor.degrees * Math.PI) / 180) *
              (prop.motion === 'towerTrapdoor' ? 1 : -1);
          if (prop.motion === 'towerWindmill') {
            const next = stepTowerWindmill(
              windmillDegrees[index]!,
              course.difficulty === 'pipsqueak',
            );
            windmillDegrees[index] = next.degrees;
            propAngles[index] = (next.degrees * Math.PI) / 180;
            if (next.whoosh) sound = 'Whoosh';
          }
          if (sound)
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound,
              gain: hamsterballSoundGain(
                prop.origin,
                players.map((p) => p.position),
              ),
            });
          physics.setHamsterballPropAngle?.(index, propAngles[index]!);
        }
      }
      for (const catapult of catapults) {
        for (let n = 0; n < nativeUpdates; n++) {
          const previousAngle = catapult.state.angleDegrees;
          const result = stepTowerCatapult(catapult.state);
          catapult.state = result.state;
          const owner = catapult.carrier;
          if (owner !== undefined) {
            const player = players[owner]!;
            if (player.life !== 'active') {
              physics.setMarbleKinematic(owner, false);
              catapult.carrier = undefined;
              continue;
            }
            player.position = carryTowerCatapultMarble(
              player.position,
              catapult.prop.origin,
              previousAngle,
              result.state.angleDegrees,
              REMASTER_PHYSICS.marbleRadius,
              catapult.prop.yaw,
            );
            physics.setMarblePosition(owner, player.position);
            if (result.snap)
              events.push({
                type: 'hamsterballSfx',
                player: player.id,
                sound: 'Catapult',
                gain: hamsterballSoundGain(
                  catapult.prop.origin,
                  players.map((p) => p.position),
                ),
              });
            if (result.launch) {
              player.velocity = towerCatapultLaunchVelocity(
                false,
                catapult.prop.yaw,
                isArena,
              );
              player.grounded = false;
              player.wasGrounded = false;
              player.airPhysicsSeconds = 0;
              player.crossedFallLimit = false;
              player.noControl = 10 * HAMSTERBALL_TICK_SECONDS;
              physics.setMarbleKinematic(owner, false);
              physics.setMarbleVelocity?.(owner, player.velocity);
              catapult.carrier = undefined;
            }
          }
        }
        const angle = (catapult.state.angleDegrees * Math.PI) / 180;
        propAngles[catapult.index] = angle;
        physics.setHamsterballPropAngle?.(catapult.index, angle);
      }
      for (const lift of arenaLifts) {
        const wasReleased = lift.state.released;
        for (let n = 0; n < nativeUpdates; n++)
          lift.state = stepArenaLift(lift.state, lift.home.y, arenaFloor);
        const player = players[lift.player - 1]!;
        const idx = (lift.player - 1) as 0 | 1;
        if (!wasReleased) {
          player.position = {
            x: lift.home.x,
            y: lift.state.height + 1 / 3,
            z: lift.home.z,
          };
          player.velocity = { x: 0, y: 0, z: 0 };
          physics.setMarblePosition(idx, player.position);
          if (lift.state.released) {
            player.life = 'active';
            player.airPeakY = player.position.y;
            player.airPhysicsSeconds = 0;
            player.crossedFallLimit = false;
            player.dizzySeconds = 80 * HAMSTERBALL_TICK_SECONDS;
            player.wasGrounded = false;
            physics.setMarbleKinematic(idx, false);
            physics.setMarbleVelocity?.(idx, player.velocity);
          }
        }
      }
      for (const prop of movingProps)
        if (prop.motion === 'drawbridge')
          for (const sound of nativeBridgeSounds(
            previousPlayElapsed,
            playElapsed,
          ))
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound,
              gain:
                0.5 *
                hamsterballSoundGain(
                  prop.origin,
                  players.map((p) => p.position),
                ),
            });
      secretMessage = Math.max(0, secretMessage - dt);
      for (let i = 0; i < secretFade.length; i++)
        if (secretFade[i]! > 0)
          secretFade[i] = Math.min(
            1,
            secretFade[i]! + (0.05 * dt) / HAMSTERBALL_TICK_SECONDS,
          );
      for (const pop of actors.step(
        dt,
        players.filter((p) => p.life === 'active').map((p) => p.position),
        players
          .filter((p) => p.life === 'melting')
          .map((p) => ({
            ...p.position,
            y: tarSurfaceY ?? p.sinkStartY,
            radius: REMASTER_PHYSICS.marbleRadius,
          })),
      ))
        events.push({
          type: 'hamsterballSfx',
          player: 1,
          sound: pop.sound,
          gain:
            (pop.sound === 'Popup' ? 1 : 0.25) *
            hamsterballSoundGain(
              pop.position,
              players.map((p) => p.position),
            ),
        });
      actorPoses = actors.snapshot();
      for (const [index, prop] of movingProps.entries())
        if (prop.motion === 'tipper') {
          const pose = tipperPoseAt(playElapsed, index);
          if (pose.lastStart > tipperStarts[index]!) {
            tipperStarts[index] = pose.lastStart;
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound: 'PlatformTick',
              gain:
                0.5 *
                hamsterballSoundGain(
                  prop.origin,
                  players.map((p) => p.position),
                ),
            });
          }
        }
      for (let i = 0; i < players.length; i++) {
        const idx = i as 0 | 1;
        const p = players[idx]!;
        if (p.life !== 'goal')
          p.remainingTime = isArena
            ? timerFrozen
              ? p.remainingTime
              : Math.max(0, p.remainingTime - dt)
            : stepHamsterballTimeBonus(
                p.remainingTime,
                timeBonuses[idx]!,
                nativeUpdates,
                timerFrozen,
              );
        p.dizzySeconds = Math.max(0, p.dizzySeconds - dt);
        p.noControl = Math.max(0, p.noControl - dt);
        p.noDizzy = Math.max(0, p.noDizzy - dt);
        p.jumpCooldownUpdates = Math.max(
          0,
          p.jumpCooldownUpdates - nativeUpdates,
        );
        if (p.bounceCooldown > 0)
          p.bounceCooldown = Math.max(0, p.bounceCooldown - dt);
        if (p.scoreAward) {
          p.scoreAward.timer = Math.max(0, p.scoreAward.timer - dt);
          if (p.scoreAward.timer <= 0) p.scoreAward = undefined;
        }
        if (p.life === 'active') {
          const inp = inputs[idx];
          if (
            inp &&
            !catapults.some((c) => c.carrier === idx) &&
            !cylinders.some((c) => c.state.passengers.includes(idx)) &&
            p.noControl <= 0 &&
            !p.crossedFallLimit &&
            p.dizzySeconds <= 80 * HAMSTERBALL_TICK_SECONDS
          ) {
            const scale =
              (inp.agility ?? 1) *
              (inp.boost ? 1.48 : 1.0) *
              (p.dizzySeconds > 0 ? 0.25 : 1);
            physics.applyPlayerForce(
              idx,
              inp.x * scale,
              inp.z * scale,
              inp.boost,
              inp.agility,
            );
          }
        } else if (p.life === 'melting') {
          p.position = {
            ...p.position,
            y: p.position.y - ((0.25 * 0.025) / HAMSTERBALL_TICK_SECONDS) * dt,
          };
          physics.setMarblePosition(idx, p.position);
          if (
            p.position.y <
            p.sinkStartY - 2.5 * REMASTER_PHYSICS.marbleRadius
          ) {
            p.life = 'falling';
            p.stateTimer = 0;
          }
        } else if (p.life === 'falling' || p.life === 'shattered') {
          p.stateTimer -= dt;
          if (p.stateTimer <= 0) {
            p.life = 'respawning';
            p.inertiaCap = 5;
            physics.setHamsterballInertia?.(idx, 5);
            p.collisionRadius = REMASTER_PHYSICS.marbleRadius;
            physics.setHamsterballMarbleSmall?.(idx, false);
            tar[idx]!.clearShell();
            p.stateTimer = isArena
              ? ARENA_RESPAWN_DURATION
              : HAMSTERBALL_RESPAWN_SECONDS;
            if (isArena && arenaLiftHomes.length) {
              const spawn = world.spawn2P[idx];
              const home = arenaLiftHomes.reduce((best, candidate) =>
                Math.hypot(candidate.x - spawn.x, candidate.z - spawn.z) <
                Math.hypot(best.x - spawn.x, best.z - spawn.z)
                  ? candidate
                  : best,
              );
              const existing = arenaLifts.findIndex(
                (lift) => lift.player === p.id,
              );
              const lift = {
                home,
                state: {
                  height: home.y,
                  wait: 50,
                  released: false,
                  returning: false,
                },
                player: p.id,
              };
              if (existing < 0) arenaLifts.push(lift);
              else arenaLifts[existing] = lift;
              p.position = { x: home.x, y: home.y + 1 / 3, z: home.z };
              p.velocity = { x: 0, y: 0, z: 0 };
              p.stateTimer = 60;
              physics.teleportMarble(idx, p.position);
              physics.setMarbleKinematic(idx, true);
            } else {
              p.respawnScale = 0;
              const respawnPos = {
                x: p.lastSafe.x,
                y: p.lastSafe.y + 0.45,
                z: p.lastSafe.z,
              };
              physics.teleportMarble(idx, respawnPos);
              physics.setMarbleKinematic(idx, true);
              p.position = { ...respawnPos };
              p.velocity = { x: 0, y: 0, z: 0 };
            }
            events.push({ type: 'respawn', player: p.id });
          }
        } else if (p.life === 'respawning') {
          p.stateTimer = Math.max(0, p.stateTimer - dt);
          if (!isArena)
            p.respawnScale = stepHamsterballRespawnScale(
              p.respawnScale,
              nativeUpdates,
            );
          if (isArena ? p.stateTimer <= 0 : p.respawnScale >= 1) {
            p.life = 'active';
            p.airPeakY = p.position.y;
            p.crossedFallLimit = false;
            p.airPhysicsSeconds = 0;
            p.dizzySeconds = 0;
            p.wasGrounded = true;
            physics.setMarbleKinematic(idx, false);
          }
        }
      }

      const prevVels = players.map((p) => ({ ...p.velocity }));
      for (let index = 0; index < players.length; index++)
        physics.setHamsterballCylinderPassenger?.(
          index as 0 | 1,
          cylinders.some((c) => c.state.passengers.includes(index as 0 | 1)),
        );
      physics.step(dt);

      let allAtGoal = true;
      let anyTimeLeft = false;

      for (let i = 0; i < players.length; i++) {
        const idx = i as 0 | 1;
        const p = players[idx]!;
        const snap = physics.readMarble(idx);
        if (p.life === 'active') {
          const previousPosition = p.position;
          p.position = { ...snap.position };
          p.velocity = { ...snap.velocity };
          const heldByCatapult = catapults.some((c) => c.carrier === idx);
          p.grounded = heldByCatapult || snap.grounded;

          let bridgeContact = heldByCatapult;
          const previousBridge = bridgeSupported[idx];
          bridgeSupported[idx] = -1;
          for (const { prop, index, bounds } of bridgeDecks) {
            const yaw = prop.yaw ?? 0,
              c = Math.cos(yaw),
              s = Math.sin(yaw);
            const dx = p.position.x - prop.origin.x,
              dz = p.position.z - prop.origin.z;
            const local = {
              x: c * dx - s * dz,
              y: p.position.y - prop.origin.y,
              z: s * dx + c * dz,
            };
            const vx = c * p.velocity.x - s * p.velocity.z;
            const vz = s * p.velocity.x + c * p.velocity.z;
            if (
              prop.motion === 'towerDrawbridge' &&
              propAngles[index]! > Math.PI / 3
            )
              continue;
            const result = resolveBridgeSupport(
              local,
              { x: vx, y: p.velocity.y, z: vz },
              bounds,
              prop.motion === 'towerDrawbridge'
                ? propAngles[index]!
                : nativeBridgePose(playElapsed).angle,
              previousBridge === index,
              dt,
            );
            if (!result) continue;
            if (result.blocked)
              local.x =
                bounds.minX *
                  Math.cos(
                    prop.motion === 'towerDrawbridge'
                      ? propAngles[index]!
                      : nativeBridgePose(playElapsed).angle,
                  ) -
                REMASTER_PHYSICS.marbleRadius -
                0.02;
            p.position = {
              x: prop.origin.x + c * local.x + s * local.z,
              y: prop.origin.y + result.height,
              z: prop.origin.z - s * local.x + c * local.z,
            };
            p.velocity = {
              x: c * result.vx + s * vz,
              y: 0,
              z: -s * result.vx + c * vz,
            };
            p.grounded = true;
            bridgeContact = true;
            if (result.supported) bridgeSupported[idx] = index;
            physics.setMarblePosition(idx, p.position);
            physics.setMarbleVelocity?.(idx, p.velocity);
          }
          const previousAir = p.airPhysicsSeconds;
          p.airPhysicsSeconds = hamsterballAirTime(
            previousAir,
            bridgeContact || (snap.hasContact ?? p.grounded),
            nativeUpdates,
          );
          const radius = p.collisionRadius;
          const center = {
            x: p.position.x,
            y: p.position.y + radius,
            z: p.position.z,
          };
          neon?.contact(p, center, events, physics);
          if (expert?.contact(p, center, events))
            awardHamsterballTimeBonus(timeBonuses[idx]!);
          if (
            p.collisionRadius < REMASTER_PHYSICS.marbleRadius &&
            vacuumPopouts.some((mesh) =>
              touchesMousetrap(center, radius, { x: 0, y: 0, z: 0 }, 0, mesh),
            )
          ) {
            p.collisionRadius = REMASTER_PHYSICS.marbleRadius;
            physics.setHamsterballMarbleSmall?.(idx, false);
            p.position = { ...p.position, y: center.y - p.collisionRadius };
            events.push({
              type: 'hamsterballSfx',
              player: p.id,
              sound: 'Popout',
              gain: hamsterballSoundGain(
                center,
                players.map((p) => p.position),
              ),
            });
          }
          if (!vacuums.some((v) => v.state.player === idx))
            for (const vacuum of vacuums) {
              if (
                vacuum.state.player !== undefined ||
                !upVacuumCanCapture(center, vacuum.config.entry)
              )
                continue;
              captureUpVacuum(vacuum.state, idx);
              p.noControl = 1000 * HAMSTERBALL_TICK_SECONDS;
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'Vac-o-sux',
                gain: hamsterballSoundGain(
                  vacuum.config.entry,
                  players.map((p) => p.position),
                ),
              });
              break;
            }
          for (const cylinder of cylinders) {
            if (
              !touchesMousetrap(
                center,
                radius + 0.03,
                cylinder.prop.origin,
                cylinder.prop.yaw ?? 0,
                cylinder.contact,
              )
            )
              continue;
            const first = touchSpeedCylinder(cylinder.state, idx);
            p.noControl = 10 * HAMSTERBALL_TICK_SECONDS;
            if (first)
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'SpeedCylinder',
                gain: hamsterballSoundGain(
                  cylinder.prop.origin,
                  players.map((p) => p.position),
                ),
              });
          }
          for (const button of timeButtons) {
            if (
              button.pressed ||
              !touchesMousetrap(
                center,
                radius,
                button.prop.origin,
                button.prop.yaw ?? 0,
                button.top,
              )
            )
              continue;
            button.pressed = true;
            propHeights[button.index] = UP_TIME_BUTTON_OFFSET;
            physics.setHamsterballPropHeight?.(
              button.index,
              UP_TIME_BUTTON_OFFSET,
            );
            awardHamsterballTimeBonus(timeBonuses[idx]!);
            events.push({
              type: 'hamsterballSfx',
              player: p.id,
              sound: 'buzzbonus',
              gain: hamsterballSoundGain(
                {
                  ...button.prop.origin,
                  y: button.prop.origin.y + UP_TIME_BUTTON_OFFSET,
                },
                players.map((p) => p.position),
              ),
            });
          }
          for (const contact of towerContacts) {
            if (
              !touchesMousetrap(
                center,
                radius + 0.03,
                { x: 0, y: 0, z: 0 },
                0,
                contact.mesh,
              )
            )
              continue;
            const trigger = contact.trigger;
            if (trigger.kind === 'safe') {
              p.safeGroup = trigger.group;
              const candidates = safeGroups.get(p.safeGroup);
              if (candidates?.length)
                p.lastSafe = {
                  ...findNearestSafeSpot(p.position, candidates, p.lastSafe),
                };
            }
            if (trigger.kind === 'trajectory') {
              p.velocity = { ...trigger.velocity };
              physics.setMarbleVelocity?.(idx, p.velocity);
            }
            if (trigger.kind === 'score') {
              const points = towerActionPoints(
                trigger,
                course.difficulty,
                p.completedActions.has(contact.index),
              );
              if (points !== 0) {
                p.score += points;
                p.scoreAward = {
                  points,
                  timer: 200 * HAMSTERBALL_TICK_SECONDS,
                };
              }
              if (trigger.once) p.completedActions.add(contact.index);
            }
            if (trigger.kind === 'jump' && p.jumpCooldownUpdates === 0) {
              p.jumpCooldownUpdates = 10;
              p.noControl = 10 * HAMSTERBALL_TICK_SECONDS;
              p.noDizzy = Math.max(p.noDizzy, 200 * HAMSTERBALL_TICK_SECONDS);
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'Fwing',
                gain: hamsterballSoundGain(
                  p.position,
                  players.map((p) => p.position),
                ),
              });
            }
          }
          for (const trigger of contactTriggers)
            if (
              trigger.kind === 'nodizzy' &&
              touchesMousetrap(
                center,
                radius,
                { x: 0, y: 0, z: 0 },
                0,
                trigger.mesh,
              )
            )
              p.noDizzy = Math.max(p.noDizzy, trigger.time);
          inertiaHits.length = 0;
          for (const trigger of inertiaTriggers) {
            const crossing = firstHamsterballSurfaceCrossing(
              trigger.mesh,
              previousPosition,
              p.position,
              radius,
            );
            const fraction =
              crossing ??
              (touchesMousetrap(
                center,
                radius,
                { x: 0, y: 0, z: 0 },
                0,
                trigger.mesh,
              )
                ? 1
                : undefined);
            if (fraction !== undefined)
              inertiaHits.push({ fraction, cap: trigger.cap });
          }
          inertiaHits.sort((a, b) => a.fraction - b.fraction);
          for (const hit of inertiaHits)
            if (p.inertiaCap !== hit.cap) {
              p.inertiaCap = hit.cap;
              physics.setHamsterballInertia?.(idx, hit.cap);
            }
          p.crossedFallLimit ||= upLifters.some((lift) =>
            crossesUpLifterLimit(
              lift.prop.world,
              lift.prop.origin,
              lift.prop.yaw ?? 0,
              propHeights[lift.index]!,
              previousPosition,
              p.position,
              radius,
            ),
          );
          p.crossedFallLimit ||= crossesHamsterballDeathSurface(
            world,
            previousPosition,
            p.position,
            radius,
          );
          // LIMIT marks an invalid fall; it does not shatter the sphere at the
          // instant of a short airborne crossing. Native contact path 0x404dd5.
          if (
            maces.some((m) =>
              isArena
                ? maceImpacts.has(m.index) &&
                  m.strikePoint !== undefined &&
                  Math.hypot(
                    center.x - m.strikePoint.x,
                    center.y - m.strikePoint.y,
                    center.z - m.strikePoint.z,
                  ) < 2
                : towerMaceDeadly(m.state) &&
                  touchesMousetrap(
                    towerPropLocal(
                      center,
                      m.prop.origin,
                      m.prop.yaw ?? 0,
                      propAngles[m.index]!,
                      'z',
                    ),
                    radius,
                    { x: 0, y: 0, z: 0 },
                    0,
                    m.prop.world,
                  ),
            ) ||
            expert?.deadly(p.id) ||
            p.airPhysicsSeconds >= 1 ||
            (p.crossedFallLimit && p.grounded && !p.wasGrounded) ||
            crossesHamsterballDeathSurface(
              world,
              previousPosition,
              p.position,
              radius,
              'break',
            )
          ) {
            p.life = 'shattered';
            p.stateTimer = FALL_RESPAWN_DELAY;
            p.crossedFallLimit = false;
            p.airPhysicsSeconds = 0;
            p.dizzySeconds = 0;
            physics.setMarbleKinematic(idx, true);
            events.push({ type: 'shatter', player: p.id });
            allAtGoal = false;
            if (p.remainingTime > 0 || timeBonuses[idx]!.pending > 0)
              anyTimeLeft = true;
            continue;
          }

          // Detect sharp horizontal wall bounce for audio feedback
          const prevV = prevVels[idx]!;
          const dvXZ = Math.hypot(
            p.velocity.x - prevV.x,
            p.velocity.z - prevV.z,
          );
          if (dvXZ > 3.2 && p.bounceCooldown <= 0) {
            p.bounceCooldown = 0.14;
            events.push({
              type: 'wallBounce',
              player: p.id,
              intensity: Math.min(1, dvXZ / 14),
            });
          }

          // Detect landing impact
          if (p.grounded && !p.wasGrounded) {
            const drop = p.airPeakY - p.position.y;
            if (drop > 0.65) {
              events.push({
                type: 'impact',
                player: p.id,
                intensity: Math.min(1, drop / 5),
              });
            }
            p.airPeakY = p.position.y;
          } else if (!p.grounded) {
            if (p.position.y > p.airPeakY) p.airPeakY = p.position.y;
          } else {
            p.airPeakY = p.position.y;
          }
          if (
            p.grounded &&
            !p.wasGrounded &&
            previousAir >= 0.1 &&
            p.noDizzy <= 0
          ) {
            p.dizzySeconds = 100 * HAMSTERBALL_TICK_SECONDS;
            p.velocity = {
              x: p.velocity.x * 0.5,
              y: p.velocity.y * 1.25,
              z: p.velocity.z * 0.5,
            };
            physics.setMarbleVelocity?.(idx, p.velocity);
            events.push({ type: 'dizzy', player: p.id });
          }
          p.wasGrounded = p.grounded;

          const audioTimers = pipeAudioTimers[i]!;
          for (let category = 0; category < 3; category++)
            audioTimers[category] = Math.max(0, audioTimers[category]! - dt);
          for (const trigger of pipeTriggers) {
            if (audioTimers[trigger.index]! > 0) continue;
            if (
              trigger.index === 0 &&
              Math.hypot(p.velocity.x, p.velocity.y, p.velocity.z) <=
                (2 * 0.025) / HAMSTERBALL_TICK_SECONDS
            )
              continue;
            if (
              !touchesMousetrap(
                center,
                REMASTER_PHYSICS.marbleRadius,
                { x: 0, y: 0, z: 0 },
                0,
                trigger.mesh,
              )
            )
              continue;
            audioTimers[trigger.index] =
              (trigger.index === 1 ? 10 : 50) * HAMSTERBALL_TICK_SECONDS;
            const gain =
              trigger.index === 1 ? 0.25 + Math.floor(random() * 5) / 5 : 1;
            const sound =
              trigger.index === 0
                ? 'DropIn'
                : trigger.index === 2
                  ? 'Popout'
                  : (['PipeBump1', 'PipeBump2', 'PipeBump3'] as const)[
                      Math.floor(random() * 3)
                    ]!;
            events.push({ type: 'hamsterballSfx', player: p.id, sound, gain });
          }

          for (const bumper of bumpers) {
            const touching = touchesMousetrap(
              center,
              radius + 0.03,
              { x: 0, y: 0, z: 0 },
              0,
              bumper.mesh,
            );
            if (touching && !bumperContacts[idx]!.has(bumper.name)) {
              p.velocity = cascadeBumperVelocity(p.velocity);
              physics.setMarbleVelocity?.(idx, p.velocity);
              bumperFlashes[bumper.name] = 1;
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'Bumper',
                gain: 1,
              });
            }
            if (touching) bumperContacts[idx]!.add(bumper.name);
            else bumperContacts[idx]!.delete(bumper.name);
          }
          const previousGlue = p.glueContact;
          p.glueContact = false;
          for (const actor of actorPoses)
            if (
              actor.kind === 'gluebie' &&
              Math.hypot(
                center.x - actor.position.x,
                center.y - actor.position.y,
                center.z - actor.position.z,
              ) < actor.radius
            ) {
              actors.touch(actor.id);
              p.glueContact = true;
              const slow = Math.pow(0.95, dt / HAMSTERBALL_TICK_SECONDS);
              p.velocity = {
                x: p.velocity.x * slow,
                y: p.velocity.y * slow,
                z: p.velocity.z * slow,
              };
              physics.setMarbleVelocity?.(idx, p.velocity);
            }
          if (p.glueContact && !previousGlue) tar[idx]!.touch();
          for (const trigger of contactTriggers)
            if (
              trigger.kind !== 'nodizzy' &&
              touchesMousetrap(
                center,
                // Havok rests a sphere slightly above a triangle (contact margin).
                // Include that gap when matching the native solid TARPIT callback.
                radius + 0.03,
                { x: 0, y: 0, z: 0 },
                0,
                trigger.mesh,
              )
            ) {
              p.life = 'melting';
              p.sinkStartY = p.position.y;
              physics.setMarbleKinematic(idx, true);
              p.velocity = { x: 0, y: 0, z: 0 };
            }
          for (const catapult of catapults) {
            if (
              catapult.state.phase !== 'idle' ||
              catapult.carrier !== undefined
            )
              continue;
            if (
              touchesMousetrap(
                center,
                radius + 0.03,
                catapult.prop.origin,
                catapult.prop.yaw ?? 0,
                catapult.trigger,
              )
            ) {
              catapult.state = armTowerCatapult(catapult.state);
              catapult.carrier = idx;
              p.velocity = { x: 0, y: 0, z: 0 };
              p.grounded = true;
              p.wasGrounded = true;
              p.airPhysicsSeconds = 0;
              p.dizzySeconds = 0;
              p.crossedFallLimit = false;
              physics.setMarbleVelocity?.(idx, p.velocity);
              physics.setMarbleKinematic(idx, true);
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'DropInShort',
                gain: 1,
              });
            }
          }
          if (
            towerProps.some(({ prop }) => prop.motion === 'towerDrawbridge') &&
            touchesMousetrap(center, radius, { x: 0, y: 0, z: 0 }, 0, sesame)
          )
            towerBridge = triggerTowerDrawbridge(towerBridge);
          for (const { prop, index } of towerProps) {
            if (
              prop.motion !== 'towerTrapdoor' &&
              prop.motion !== 'towerTrapdoorReverse'
            )
              continue;
            const local = towerPropLocal(
              center,
              prop.origin,
              prop.yaw ?? 0,
              propAngles[index]!,
              'x',
            );
            if (
              touchesMousetrap(
                local,
                radius + 0.03,
                { x: 0, y: 0, z: 0 },
                0,
                prop.world,
              )
            ) {
              const contact = touchTowerTrapdoor(towerTrapdoor);
              towerTrapdoor = contact.state;
              if (contact.sound)
                events.push({
                  type: 'hamsterballSfx',
                  player: p.id,
                  sound: 'Trapdoor',
                  gain: hamsterballSoundGain(
                    prop.origin,
                    players.map((p) => p.position),
                  ),
                });
            }
          }
          if (
            maces.length &&
            touchesMousetrap(
              center,
              radius,
              { x: 0, y: 0, z: 0 },
              0,
              maceTrigger,
            )
          )
            for (const mace of maces)
              mace.state = activateTowerMace(mace.state);
          if (
            chomperOrigin &&
            touchesMousetrap(
              center,
              // Match the native contact despite Havok’s resting margin.
              radius + 0.03,
              { x: 0, y: 0, z: 0 },
              0,
              biteTrigger,
            )
          )
            chomperBitten = true;
          let onSwirl = false;
          for (const [index, prop] of movingProps.entries()) {
            if (
              (prop.motion === 'secret' || prop.motion === 'secretUnlock') &&
              touchesLevel3Prop(
                center,
                radius,
                prop,
                playElapsed,
                index,
                'N:SECRET',
              )
            )
              secretFade[index] = Math.max(secretFade[index]!, 0.05);
            const unlockContact =
              prop.motion === 'secretUnlock' &&
              touchesLevel3Prop(
                center,
                radius + SECRET_UNLOCK_TILE_LIFT + 0.03,
                prop,
                playElapsed,
                index,
                'N:UNLOCKSECRET',
              );
            if (unlockContact)
              secretFade[index] = Math.max(secretFade[index]!, 0.05);
            if (unlockContact && !secretAnnounced) {
              secretMessage = 4;
              secretAnnounced = true;
            }
            if (unlockContact && !secretUnlocked) {
              secretUnlocked = true;
              events.push({
                type: 'hamsterballSfx',
                player: p.id,
                sound: 'Unlock',
                gain: 1,
              });
            }
            if (
              prop.motion === 'tipper' &&
              touchesLevel3Prop(
                center,
                radius,
                prop,
                playElapsed,
                index,
                'N:NOCONTROL',
              )
            )
              p.noControl = 10 * HAMSTERBALL_TICK_SECONDS;
            if (
              prop.motion === 'waterwheel' &&
              touchesLevel3Prop(
                center,
                radius,
                prop,
                playElapsed,
                index,
                'N:WHEELEMBED',
              )
            ) {
              const a =
                  (((-5 * Math.PI) / 180) * dt) / HAMSTERBALL_TICK_SECONDS,
                dy = p.position.y - prop.origin.y,
                dz = p.position.z - prop.origin.z;
              p.position = {
                x: p.position.x,
                y: prop.origin.y + Math.cos(a) * dy - Math.sin(a) * dz,
                z: prop.origin.z + Math.sin(a) * dy + Math.cos(a) * dz,
              };
              physics.setMarblePosition(idx, p.position);
              p.noControl = 50 * HAMSTERBALL_TICK_SECONDS;
            } else if (
              prop.motion === 'waterwheel' &&
              touchesLevel3Prop(
                center,
                radius,
                prop,
                playElapsed,
                index,
                'N:WATERWHEEL',
              )
            ) {
              const a =
                  (((-0.5 * Math.PI) / 180) * dt) / HAMSTERBALL_TICK_SECONDS,
                dy = p.position.y - prop.origin.y,
                dz = p.position.z - prop.origin.z;
              p.position = {
                x: p.position.x,
                y: prop.origin.y + Math.cos(a) * dy - Math.sin(a) * dz,
                z: prop.origin.z + Math.sin(a) * dy + Math.cos(a) * dz,
              };
              physics.setMarblePosition(idx, p.position);
            }
            if (
              (prop.motion === 'swirl' || prop.motion === 'arenaSwirl') &&
              touchesLevel3Prop(
                center,
                radius,
                prop,
                playElapsed,
                index,
                'N:SWIRL',
              )
            ) {
              const spun = swirlStep(
                p.position,
                p.velocity,
                prop.origin,
                dt,
                prop.motion === 'arenaSwirl'
                  ? ((((arenaSpinnyPose(playElapsed).angle -
                      arenaSpinnyPose(previousPlayElapsed).angle) *
                      180) /
                      Math.PI) *
                      HAMSTERBALL_TICK_SECONDS) /
                      dt
                  : prop.swirlDegreesPerTick,
              );
              p.position = spun.position;
              p.velocity = spun.velocity;
              p.swirlRelease = 5 * HAMSTERBALL_TICK_SECONDS;
              p.swirlReleaseSpeed = spun.releaseSpeed;
              onSwirl = true;
              physics.setMarblePosition(idx, p.position);
              physics.setMarbleVelocity?.(idx, p.velocity);
            }
          }
          if (!onSwirl && p.swirlRelease > 0) {
            p.swirlRelease -= dt;
            if (p.swirlRelease <= 0) {
              const speed = Math.hypot(
                  p.velocity.x,
                  p.velocity.y,
                  p.velocity.z,
                ),
                gain =
                  speed > p.swirlReleaseSpeed ? p.swirlReleaseSpeed / speed : 1;
              physics.setMarbleVelocity?.(idx, {
                x: p.velocity.x * gain,
                y: p.velocity.y * gain,
                z: p.velocity.z * gain,
              });
            }
          }
          if (p.life !== 'active') {
            allAtGoal = false;
            if (p.remainingTime > 0 || timeBonuses[idx]!.pending > 0)
              anyTimeLeft = true;
            continue;
          }

          // Update progress score & nearest safe respawn spot
          const spawn0 = spawnOf(idx);
          const dist = Math.hypot(
            p.position.x - spawn0.x,
            p.position.z - spawn0.z,
          );
          if (!isArena && dist > p.maxDistFromStart + 1.2) {
            p.score += Math.round(
              (dist - p.maxDistFromStart) *
                20 *
                hamsterballScoreMultiplier(course.difficulty),
            );
            p.maxDistFromStart = dist;
          }
          if (!isArena && p.grounded && world.safeSpots.length > 0) {
            if (p.safeGroup && !safeGroups.has(p.safeGroup)) p.safeGroup = '';
            const nearest = findNearestSafeSpot(
              p.position,
              p.safeGroup ? safeGroups.get(p.safeGroup)! : world.safeSpots,
              p.lastSafe,
            );
            if (
              Math.hypot(nearest.x - p.position.x, nearest.z - p.position.z) <
                4.5 &&
              Math.abs(nearest.y - p.position.y) < 1.8
            ) {
              p.lastSafe = { ...nearest };
            }
          }

          // Check GOAL trigger first, then true off-course fall-out (never kill while sliding down a steep ramp!)
          if (
            !isArena &&
            world.goalBounds &&
            isInsideBounds(p.position, world.goalBounds)
          ) {
            p.life = 'goal';
            goalOwner ??= p.id;
            physics.setMarbleKinematic(idx, true);
            const timeBonus = Math.round(
              Math.round(p.remainingTime) *
                100 *
                hamsterballScoreMultiplier(course.difficulty),
            );
            p.score += timeBonus;
            p.scoreAward = { points: timeBonus, timer: 2.5 };
            events.push({ type: 'goal', player: p.id, timeBonus });
          } else {
            // Only the actual course bottom is a fallback. A fixed free-fall
            // duration incorrectly killed long legal pipe descents and jumps.
            if (p.position.y < world.limitMinY - 1.5) {
              p.life = 'falling';
              p.stateTimer = FALL_RESPAWN_DELAY;
              p.crossedFallLimit = false;
              p.airPhysicsSeconds = 0;
              p.dizzySeconds = 0;
              physics.setMarbleKinematic(idx, true);
              events.push({ type: 'fall', player: p.id });
            }
          }
        }

        tar[idx]!.step(
          dt,
          p.position,
          p.life === 'active' ? p.velocity : { x: 0, y: 0, z: 0 },
          p.life === 'active' && p.grounded,
          p.collisionRadius,
          cylinderRolling[idx],
        );
        if (p.life !== 'goal') allAtGoal = false;
        if (
          p.remainingTime > 0 ||
          timeBonuses[idx]!.pending > 0 ||
          p.life === 'goal'
        )
          anyTimeLeft = true;
      }

      // Native steering decision graph 0x407887..0x407ccd; Havok owns motion/collisions.
      const targets = players
        .filter((p) => p.life === 'active')
        .map((p) => ({
          ...p.position,
          y: p.position.y + REMASTER_PHYSICS.marbleRadius,
        }));
      for (const [index, bb] of badBalls.entries()) {
        if (bb.hitCooldown > 0)
          bb.hitCooldown = Math.max(0, bb.hitCooldown - dt);
        if (physics.readBadBall) bb.pos = { ...physics.readBadBall(index) };
        const direction = badBallSteering(
          { ...bb.pos, y: bb.pos.y + 0.875 },
          bb.home,
          bb.chaseRadius,
          bb.homeRadius,
          bb.angle,
          targets,
        );
        bb.angle += (2 * dt) / HAMSTERBALL_TICK_SECONDS;
        if (physics.steerBadBall) {
          physics.steerBadBall(index, direction.x, direction.z);
        }
        for (let i = 0; i < players.length; i++) {
          const p = players[i]!;
          if (p.life !== 'active' || bb.hitCooldown > 0) continue;
          const cdx = p.position.x - bb.pos.x;
          const cdy = p.position.y - bb.pos.y;
          const cdz = p.position.z - bb.pos.z;
          const cdist = Math.hypot(cdx, cdz);
          if (
            cdist < REMASTER_PHYSICS.marbleRadius + 0.875 + 0.05 &&
            Math.abs(cdy) < 1.1
          ) {
            bb.hitCooldown = 0.65;
            const inv = cdist > 0.01 ? 1 / cdist : 1;
            if (!physics.steerBadBall)
              physics.setMarbleVelocity?.(i as 0 | 1, {
                x: p.velocity.x + cdx * inv * 6.5,
                y: Math.max(p.velocity.y, 2.2),
                z: p.velocity.z + cdz * inv * 6.5,
              });
            events.push({ type: 'marbleClack', player: p.id, intensity: 0.9 });
          }
        }
      }

      // Mousetrap spring-bump hazards
      for (let m = 0; m < world.mousetraps.length; m++) {
        if (mousetrapCooldowns[m]! > 0) {
          mousetrapCooldowns[m] = Math.max(0, mousetrapCooldowns[m]! - dt);
        }
        const trap = world.mousetraps[m]!;
        for (let i = 0; i < players.length; i++) {
          const p = players[i]!;
          if (p.life !== 'active' || mousetrapCooldowns[m]! > 0) continue;
          const tdx = p.position.x - trap.x;
          const tdy = p.position.y - trap.y;
          const tdz = p.position.z - trap.z;
          const tdist = Math.hypot(tdx, tdz);
          const yaw =
            (-(world.mousetrapRotations?.[m]?.y ?? 0) * Math.PI) / 180;
          const touching = world.mousetrapMesh
            ? touchesMousetrap(
                {
                  x: p.position.x,
                  y: p.position.y + REMASTER_PHYSICS.marbleRadius,
                  z: p.position.z,
                },
                REMASTER_PHYSICS.marbleRadius,
                trap,
                yaw,
                world.mousetrapMesh,
              )
            : tdist < 1.15 && Math.abs(tdy) < 1.2;
          if (touching) {
            mousetrapCooldowns[m] =
              MOUSETRAP_FLIGHT_TICKS * HAMSTERBALL_TICK_SECONDS;
            const speed = Math.hypot(p.velocity.x, p.velocity.z);
            const inv = speed > 0 ? 1 / speed : 0;
            const perSecond = 0.025 / HAMSTERBALL_TICK_SECONDS;
            physics.setMarbleVelocity?.(i as 0 | 1, {
              x: p.velocity.x * inv * 20 * perSecond,
              y: 15 * perSecond,
              z: p.velocity.z * inv * 20 * perSecond,
            });
            events.push({ type: 'catapult', player: p.id });
          }
        }
      }

      if (chomperOrigin)
        for (let n = 0; n < nativeUpdates; n++) {
          if (chomperBitten) chomper = biteTowerChomper(chomper);
          const next = stepTowerChomper(chomper, random);
          chomper = next.state;
          if (next.chomp)
            events.push({
              type: 'hamsterballSfx',
              player: 1,
              sound: 'Chomp',
              gain: hamsterballSoundGain(
                chomperOrigin,
                players.map((p) => p.position),
              ),
            });
        }
      remainingTime = Math.max(...players.map((pl) => pl.remainingTime));

      // Low-time countdown ticks
      if (!timerFrozen && remainingTime > 0 && remainingTime <= 10) {
        const sec = Math.ceil(remainingTime);
        if (sec !== lastCountdownSec) {
          lastCountdownSec = sec;
          events.push({ type: 'countdownTick', remainingSeconds: sec });
        }
      }

      // Note: The arcade Magic Wand (+10 SEC) is specific to Marble Madness courses
      // and is intentionally disabled on Hamsterball courses.

      if (isArena) {
        const eliminated = events
          .filter((e) => e.type === 'fall' || e.type === 'shatter')
          .map((e) => (e.player - 1) as 0 | 1);
        arena = stepHamsterballArena(
          arena,
          dt,
          eliminated,
          players.map((p) => p.life === 'active'),
          timerFrozen,
        );
        for (let i = 0; i < players.length; i++) {
          players[i]!.score = arena.scores[i as 0 | 1];
          players[i]!.remainingTime = arena.clock / 100;
        }
        remainingTime = arena.clock / 100;
        goalOwner = arena.winner;
        if (arena.winner) {
          phase = 'finished';
          for (let i = 0; i < players.length; i++)
            physics.setMarbleKinematic(i as 0 | 1, true);
        }
      } else if (allAtGoal) {
        phase = 'finished';
      } else if (!anyTimeLeft && !timerFrozen) {
        phase = 'gameOver';
        events.push({ type: 'gameOver' });
      }

      return buildSnapshot(events);
    },

    get snapshot(): RemasterSnapshot {
      return buildSnapshot([]);
    },
  };
}
