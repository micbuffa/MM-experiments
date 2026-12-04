import { deathSurfaceFixture } from './hamsterballTestFixtures';
import { describe, expect, it } from 'vitest';
import type {
  PhysicsMarbleSnapshot,
  RemasterPhysicsBackend,
} from '../engine/remasterSimulation';
import {
  getHamsterballCourse,
  HAMSTERBALL_UP_RACE,
} from './hamsterballCatalog';
import { createHamsterballSimulation } from './createHamsterballSimulation';
import type { ParsedMeshWorld } from './parseMeshWorld';
import { emptyWorldFixture } from './hamsterballTestFixtures';

function makeMockWorld(): ParsedMeshWorld {
  return {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    uvs: new Float32Array(0),
    batches: [],
    markers: [],
    splines: [],
    lights: [],
    spawn1P: { x: 0, y: 1, z: 0 },
    spawn2P: [
      { x: -1, y: 1, z: 0 },
      { x: 1, y: 1, z: 0 },
    ],
    safeSpots: [
      { x: 0, y: 1, z: 0 },
      { x: 5, y: 1, z: -5 },
    ],
    flags: [],
    badBalls: [],
    mousetraps: [],
    goalBounds: { minX: 9, maxX: 11, minY: 0, maxY: 2, minZ: -11, maxZ: -9 },
    limitMinY: -5,
    noDizzyBounds: [],
    popoutBounds: [],
    courseBounds: {
      minX: -2,
      maxX: 12,
      minY: -5,
      maxY: 3,
      minZ: -12,
      maxZ: 2,
    },
  };
}

function makeStubPhysics(): RemasterPhysicsBackend & {
  marbles: PhysicsMarbleSnapshot[];
  lastForce: { x: number; z: number };
} {
  const marbles: PhysicsMarbleSnapshot[] = [
    {
      position: { x: 0, y: 1.35, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    },
  ];
  const stub = {
    marbles,
    lastForce: { x: 0, z: 0 },
    step() {},
    readMarble(idx: 0 | 1): PhysicsMarbleSnapshot {
      const m = marbles[idx] ?? marbles[0]!;
      return {
        position: { ...m.position },
        velocity: { ...m.velocity },
        grounded: m.grounded,
        impactSpeed: m.impactSpeed,
        ...(m.hasContact === undefined ? {} : { hasContact: m.hasContact }),
      };
    },
    applyPlayerForce(_idx: 0 | 1, fx: number, fz: number) {
      stub.lastForce = { x: fx, z: fz };
    },
    teleportMarble(idx: 0 | 1, pos: { x: number; y: number; z: number }) {
      marbles[idx] = {
        position: { ...pos },
        velocity: { x: 0, y: 0, z: 0 },
        grounded: true,
        impactSpeed: 0,
      };
    },
    setMarblePosition(idx: 0 | 1, pos: { x: number; y: number; z: number }) {
      const prev = marbles[idx] ?? marbles[0]!;
      marbles[idx] = { ...prev, position: { ...pos } };
    },
    setMarbleKinematic() {},
    setMarbleVelocity() {},
    setMarbleSurface() {},
  };
  return stub;
}

it('runs Neon floors during the opening and preserves sub-tick time through skip and reset', () => {
  const model = emptyWorldFixture();
  const sim = createHamsterballSimulation(
    makeMockWorld(),
    getHamsterballCourse(7)!,
    makeStubPhysics(),
    false,
    [0, 0],
    () => 0,
    [{ world: model, origin: { x: 100, y: 0, z: 0 }, motion: 'neonFloor' }],
  );
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([true]);
  sim.step(0.005, []);
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([true]);
  sim.step(0.006, []);
  expect(sim.snapshot.phase).toBe('opening');
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([false]);
  sim.step(0.044, []);
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([true]);
  sim.reset();
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([true]);
  sim.step(0.005, []);
  sim.skipOpening();
  sim.step(0.006, []);
  expect(sim.snapshot.phase).toBe('playing');
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([false]);
  sim.step(0.044, []);
  expect(sim.snapshot.hamsterballNeon!.visible).toEqual([true]);
});

describe('createHamsterballSimulation', () => {
  it('requires the center of GOAL, rejects its edges and awards arrival only once', () => {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(1)!,
      physics,
      false,
    );
    sim.skipOpening();
    for (const [x, y, z] of [
      [9, 1, -10],
      [11, 1, -10],
      [10, 1, -11],
      [10, 1, -9],
      [10, -2, -10],
      [10, 4, -10],
    ]) {
      physics.marbles[0] = {
        position: { x: x!, y: y!, z: z! },
        velocity: { x: 0, y: 0, z: 0 },
        grounded: true,
        impactSpeed: 0,
      };
      expect(sim.step(0.011, []).events.some((e) => e.type === 'goal')).toBe(
        false,
      );
    }
    physics.marbles[0] = {
      position: { x: 10, y: 1, z: -10 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    expect(sim.step(0.011, []).goalOwner).toBe(1);
    expect(sim.step(0.011, []).events.some((e) => e.type === 'goal')).toBe(
      false,
    );
    sim.reset();
    expect(sim.snapshot.goalOwner).toBeUndefined();
  });
  it('emits the collision sound at the physical sphere contact distance', () => {
    const world: ParsedMeshWorld = {
      ...makeMockWorld(),
      badBalls: [
        { home: { x: 3, y: 1, z: 0 }, chaseRadius: 7.5, homeRadius: 9.375 },
      ],
    };
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(2)!,
      physics,
      false,
    );
    sim.skipOpening();
    physics.marbles[0] = {
      position: { x: 1.5, y: 1, z: 0 },
      velocity: { x: 1, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    expect(
      sim.step(1 / 60, []).events.some((event) => event.type === 'marbleClack'),
    ).toBe(true);
    expect(
      sim.step(1 / 60, []).events.some((event) => event.type === 'marbleClack'),
    ).toBe(false);
  });
  it('uses original pipe contact sounds and per-category cooldowns, with injected randomness', () => {
    const base = makeMockWorld();
    const color = { r: 1, g: 1, b: 1, a: 1 };
    const world: ParsedMeshWorld = {
      ...base,
      positions: new Float32Array([-2, 1.01, -2, 2, 1.01, -2, 0, 1.01, 2]),
      batches: ['E:DROPIN', 'E:PIPEBONK', 'E:POPOUT'].map((name) => ({
        name,
        kind: 'trigger',
        noShadow: true,
        noCollide: true,
        indices: [0, 1, 2],
        material: {
          diffuse: color,
          ambient: color,
          specular: color,
          emissive: color,
          power: 0,
          flags: 0,
          textures: [],
        },
      })),
    };
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(2)!,
      physics,
      false,
      [0, 0],
      () => 0,
    );
    sim.skipOpening();
    physics.marbles[0] = {
      position: { x: 0, y: 1, z: 0 },
      velocity: { x: 6, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    const first = sim
      .step(1 / 60, [])
      .events.filter((event) => event.type === 'hamsterballSfx');
    expect(first.map((event) => event.sound)).toEqual([
      'DropIn',
      'PipeBump1',
      'Popout',
    ]);
    expect(first[1]!.gain).toBe(0.25);
    expect(
      sim
        .step(1 / 60, [])
        .events.filter((event) => event.type === 'hamsterballSfx'),
    ).toEqual([]);
    const next: string[] = [];
    for (let i = 0; i < 6; i++)
      next.push(
        ...sim
          .step(1 / 60, [])
          .events.filter((event) => event.type === 'hamsterballSfx')
          .map((event) => event.sound),
      );
    expect(next).toEqual(['PipeBump1']);
    sim.reset();
    sim.skipOpening();
    physics.marbles[0] = {
      position: { x: 0, y: 1, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    expect(
      sim
        .step(1 / 60, [])
        .events.filter((event) => event.type === 'hamsterballSfx')
        .map((event) => event.sound),
    ).toEqual(['PipeBump1', 'Popout']);
  });

  it('progresses from opening to playing, updates safeSpot, respawns on fall, and finishes at GOAL', () => {
    const world = makeMockWorld();
    const course = getHamsterballCourse(1)!;
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(world, course, physics, false);

    expect(sim.snapshot.phase).toBe('opening');
    sim.skipOpening();
    expect(sim.snapshot.phase).toBe('playing');

    // Move near second SAFESPOT and verify progress score & lastSafe update
    physics.marbles[0] = {
      position: { x: 5, y: 1.35, z: -5 },
      velocity: { x: 4, y: 0, z: -4 },
      grounded: true,
      impactSpeed: 0,
    };
    const s1 = sim.step(1 / 60, [{ x: 1, z: -1, boost: true, agility: 1.15 }]);
    expect(s1.players[0]!.score).toBeGreaterThan(0);
    expect(s1.players[0]!.lastSafe).toEqual({ x: 5, y: 1, z: -5 });
    expect(physics.lastForce.x).toBeGreaterThan(1.5);

    // Fall below limitMinY - 1.5 -> falling -> respawn at lastSafe
    physics.marbles[0] = {
      position: { x: 5, y: -7.5, z: -5 },
      velocity: { x: 0, y: -12, z: 0 },
      grounded: false,
      impactSpeed: 0,
    };
    const sFall = sim.step(1 / 60, []);
    expect(sFall.players[0]!.life).toBe('falling');
    expect(sFall.events.some((e) => e.type === 'fall')).toBe(true);

    let sawRespawn = false;
    for (let i = 0; i < 120; i++) {
      const s = sim.step(1 / 60, []);
      if (s.events.some((e) => e.type === 'respawn')) sawRespawn = true;
    }
    expect(sawRespawn).toBe(true);
    expect(sim.snapshot.players[0]!.life).toBe('active');
    expect(sim.snapshot.players[0]!.position.x).toBe(5);

    // Reach GOAL -> finished with time bonus
    physics.marbles[0] = {
      position: { x: 10, y: 1, z: -10 },
      velocity: { x: 1, y: 0, z: -1 },
      grounded: true,
      impactSpeed: 0,
    };
    const sGoal = sim.step(1 / 60, []);
    expect(sGoal.phase).toBe('finished');
    expect(sGoal.events.some((e) => e.type === 'goal')).toBe(true);

    // Reset returns cleanly to opening
    sim.reset();
    expect(sim.snapshot.phase).toBe('opening');
  });

  it('never triggers the Marble Madness Magic Wand on Hamsterball and ends in gameOver when time expires', () => {
    const world = makeMockWorld();
    const course = { ...getHamsterballCourse(1)!, timerSeconds: 20 };
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(world, course, physics, false);
    sim.skipOpening();

    let sawWand = false;
    let sawGameOver = false;
    for (let i = 0; i < 1500; i++) {
      const s = sim.step(1 / 60, []);
      if (s.events.some((e) => e.type === 'magicWand')) sawWand = true;
      if (s.phase === 'gameOver') {
        sawGameOver = true;
        break;
      }
    }
    expect(sawWand).toBe(false);
    expect(sawGameOver).toBe(true);
  });

  it('simulates BadBall patrol/chase knockback and Mousetrap spring bumps', () => {
    const world: ParsedMeshWorld = {
      ...makeMockWorld(),
      badBalls: [{ home: { x: 3, y: 1, z: 0 }, chaseRadius: 6, homeRadius: 8 }],
      mousetraps: [{ x: 6, y: 1, z: 0 }],
    };
    const course = getHamsterballCourse(2)!;
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(world, course, physics, false);
    sim.skipOpening();

    // Place player within BadBall chaseRadius -> BadBall approaches and bumps player
    physics.marbles[0] = {
      position: { x: 2.5, y: 1, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    let sawClack = false;
    for (let i = 0; i < 30; i++) {
      const s = sim.step(1 / 60, []);
      if (s.events.some((e) => e.type === 'marbleClack')) sawClack = true;
    }
    expect(sawClack).toBe(true);
    expect(sim.snapshot.enemies).toHaveLength(1);

    // Move player onto Mousetrap -> spring snap emits catapult (Snap.ogg) + exposes mousetrapTimers
    physics.marbles[0] = {
      position: { x: 6.2, y: 1, z: 0 },
      velocity: { x: 1, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    const sTrap = sim.step(1 / 60, []);
    expect(sTrap.events.some((e) => e.type === 'catapult')).toBe(true);
    expect(sTrap.mousetrapTimers?.[0]).toBeCloseTo(52 * 0.011);
  });
});

it('shatters on a local high LIMIT, respawns safely, and allows falls outside it', () => {
  const world = {
    ...makeMockWorld(),
    ...deathSurfaceFixture(),
    limitMinY: -100,
  };
  const physics = makeStubPhysics();
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(2)!,
    physics,
    false,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 5, z: 0 },
    velocity: { x: 0, y: -10, z: 0 },
    grounded: false,
    impactSpeed: 0,
  };
  sim.step(0.01, []);
  physics.marbles[0] = {
    position: { x: 0, y: -2, z: 0 },
    velocity: { x: 0, y: -10, z: 0 },
    grounded: false,
    impactSpeed: 0,
  };
  const airborne = sim.step(0.01, []);
  expect(airborne.players[0]!.life).toBe('active');
  expect(airborne.events.some((e) => e.type === 'shatter')).toBe(false);
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    grounded: true,
    velocity: { x: 0, y: 0, z: 0 },
  };
  const dead = sim.step(0.01, []);
  expect(dead.players[0]!.life).toBe('shattered');
  expect(dead.events.filter((e) => e.type === 'shatter')).toHaveLength(1);
  expect(sim.step(0.1, []).events.some((e) => e.type === 'shatter')).toBe(
    false,
  );
  expect(sim.step(0.8, []).players[0]!.life).toBe('respawning');
  expect(sim.step(0.6, []).players[0]!.life).toBe('respawning');
  expect(sim.step(0.6, []).players[0]!.life).toBe('active');
  physics.marbles[0] = {
    position: { x: 4, y: 4, z: 0 },
    velocity: { x: 0, y: -10, z: 0 },
    grounded: false,
    impactSpeed: 0,
  };
  sim.step(0.01, []);
  physics.marbles[0] = {
    position: { x: 4, y: -2, z: 0 },
    velocity: { x: 0, y: -10, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  expect(sim.step(0.01, []).players[0]!.life).toBe('active');
});
it('keeps input and countdown frozen throughout the ten-second introduction and supports skipping/reset', () => {
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(2)!,
      physics,
      false,
    );
  const initial = sim.step(0, []);
  let snap = initial;
  for (let i = 0; i < 9; i++)
    snap = sim.step(1, [{ x: 1, z: 1, boost: false }]);
  expect(snap.phase).toBe('opening');
  expect(snap.remainingTime).toBe(initial.remainingTime);
  expect(physics.lastForce.x).toBe(0);
  expect(sim.step(1, []).phase).toBe('playing');
  sim.reset();
  sim.skipOpening();
  expect(sim.step(0.01, []).phase).toBe('playing');
});

it('allows long pipe descents with wall contact rather than counting them as free fall', () => {
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      { ...makeMockWorld(), limitMinY: -200 },
      getHamsterballCourse(2)!,
      physics,
      false,
    );
  sim.skipOpening();
  for (let n = 0; n < 120; n++) {
    physics.marbles[0] = {
      position: { x: 0, y: 1 - n * 0.4, z: 0 },
      velocity: { x: 0, y: -24, z: 0 },
      grounded: false,
      hasContact: true,
      impactSpeed: 0,
    };
    expect(sim.step(1 / 60, []).players[0]!.life).toBe('active');
  }
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    grounded: true,
    velocity: { x: 0, y: 0, z: 0 },
  };
  expect(sim.step(0.01, []).players[0]!.life).toBe('active');
  expect(sim.snapshot.remainingTime).toBeLessThan(
    getHamsterballCourse(2)!.timerSeconds - 1.8,
  );
});
it('sinks in TARPIT at native speed and returns to the previous safe spot', () => {
  const fixture = deathSurfaceFixture('solid', 'N:TARPIT'),
    physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      {
        ...makeMockWorld(),
        ...fixture,
        spawn1P: { x: 0, y: 0, z: 0 },
        limitMinY: -100,
      },
      getHamsterballCourse(3)!,
      physics,
      false,
    );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  expect(sim.step(0.011, []).players[0]!.life).toBe('melting');
  const sinking = sim.step(0.11, []);
  expect(sinking.players[0]!.position.y).toBeCloseTo(-0.0625);
  expect(sinking.hamsterballAmbient?.glue).toBe(1);
  sim.step(3, []);
  expect(sim.step(0.01, []).players[0]!.life).toBe('respawning');
  expect(sim.snapshot.players[0]!.lastSafe.y).toBe(0.35);
});

it('breaks after the native continuous no-contact timer, while small drops only stun', () => {
  const physics = makeStubPhysics(),
    world = { ...makeMockWorld(), limitMinY: -200 },
    sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(2)!,
      physics,
      false,
    );
  sim.skipOpening();
  for (let n = 0; n < 100; n++) {
    physics.marbles[0] = {
      position: { x: 0, y: 1 - n * 0.1, z: 0 },
      velocity: { x: 0, y: -12, z: 0 },
      grounded: false,
      impactSpeed: 0,
    };
    expect(sim.step(0.011, []).players[0]!.life).toBe('active');
  }
  expect(sim.step(0.011, []).players[0]!.life).toBe('shattered');
  sim.reset();
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 1, z: 0 },
    velocity: { x: 0, y: -2, z: 0 },
    grounded: false,
    impactSpeed: 0,
  };
  for (let n = 0; n < 15; n++) sim.step(0.011, []);
  physics.marbles[0] = {
    position: { x: 0, y: 0.7, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  const landed = sim.step(0.011, []);
  expect(landed.players[0]!.life).toBe('active');
  expect(landed.players[0]!.dizzyTimer).toBeCloseTo(1.1);
  expect(landed.events.some((e) => e.type === 'dizzy')).toBe(true);
});

describe('Dizzy Race native contacts', () => {
  const contactProp = (
    motion: 'secretUnlock' | 'tipper' | 'swirl' | 'waterwheel',
    names: string[],
  ) => {
    const surface = deathSurfaceFixture('solid', names[0]!);
    return {
      motion,
      origin: { x: 0, y: 1, z: 0 },
      world: {
        ...makeMockWorld(),
        ...surface,
        batches: names.map((name) => ({
          ...surface.batches[0]!,
          name,
          noCollide: false,
        })),
      },
    };
  };
  it('reveals secret geometry and preserves achieved unlock on reset', () => {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(3)!,
      physics,
      false,
      [0, 0],
      () => 0,
      [contactProp('secretUnlock', ['N:UNLOCKSECRET'])],
    );
    sim.skipOpening();
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { ...physics.marbles[0]!.position, y: 1 },
    };
    const first = sim.step(0.011, []);
    expect(first.hamsterballSecretUnlocked).toBe(true);
    expect(first.hamsterballSecretMessageSeconds).toBeGreaterThan(2);
    expect(first.hamsterballSecretOpacity![0]).toBeGreaterThan(0);
    expect(
      first.events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Unlock',
      ),
    ).toHaveLength(1);
    for (let i = 0; i < 25; i++) sim.step(0.011, []);
    expect(sim.snapshot.hamsterballSecretOpacity![0]).toBe(1);
    expect(
      sim.snapshot.events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Unlock',
      ),
    ).toHaveLength(0);
    sim.reset();
    expect(sim.snapshot.hamsterballSecretUnlocked).toBe(true);
    expect(sim.snapshot.hamsterballSecretOpacity![0]).toBe(0);
    sim.skipOpening();
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { x: 0, y: 1, z: 0 },
    };
    const revisited = sim.step(0.011, []);
    expect(revisited.hamsterballSecretOpacity![0]).toBeGreaterThan(0);
    expect(revisited.hamsterballSecretMessageSeconds).toBe(4);
    expect(
      revisited.events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Unlock',
      ),
    ).toHaveLength(0);
  });
  it('touching a gluebie slows the marble, coats it, and enables its sound loop', () => {
    const world = makeMockWorld();
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      {
        ...world,
        markers: [
          {
            name: 'Gluebie',
            materials: [],
            position: { x: 0, y: 1, z: -1.375 },
            rotation: { x: 0, y: 0, z: 0 },
          },
        ],
      },
      getHamsterballCourse(3)!,
      physics,
      false,
      [0, 0],
      () => 0,
    );
    sim.skipOpening();
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      velocity: { x: 5, y: 0, z: 0 },
    };
    const touched = sim.step(0.011, []);
    expect(touched.players[0]!.hamsterballSticky).toBe(true);
    expect(touched.players[0]!.hamsterballTarPatches).toHaveLength(3);
    expect(touched.players[0]!.velocity.x).toBeLessThan(5);
    expect(touched.hamsterballAmbient!.glue).toBe(1);
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { ...physics.marbles[0]!.position, x: 6 },
    };
    const left = sim.step(0.011, []);
    expect(left.players[0]!.hamsterballSticky).toBe(false);
    expect(left.players[0]!.hamsterballTarPatches).toHaveLength(3);
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      velocity: { x: 0, y: 0, z: 0 },
    };
    expect(sim.step(3, []).players[0]!.hamsterballTarPatches).toHaveLength(3);
    sim.reset();
    expect(sim.snapshot.players[0]!.hamsterballTarPatches).toHaveLength(0);
  });
  it.each(['N:WATERWHEEL', 'N:WHEELEMBED'])(
    'carries the sphere on %s and emits the wheel ambience',
    (name) => {
      const physics = makeStubPhysics();
      const sim = createHamsterballSimulation(
        makeMockWorld(),
        getHamsterballCourse(3)!,
        physics,
        false,
        [0, 0],
        () => 0,
        [contactProp('waterwheel', [name])],
      );
      sim.skipOpening();
      physics.marbles[0] = {
        ...physics.marbles[0]!,
        position: { x: 0, y: 1, z: 1 },
      };
      const snapshot = sim.step(0.011, []);
      expect(snapshot.players[0]!.position.y).not.toBe(1);
      expect(snapshot.hamsterballAmbient!.wheel).toBeGreaterThan(0.9);
    },
  );
  it('swirl transports the player around its pivot and releases after leaving', () => {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(3)!,
      physics,
      false,
      [0, 0],
      () => 0,
      [contactProp('swirl', ['N:SWIRL'])],
    );
    sim.skipOpening();
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { x: 1, y: 1, z: 0 },
    };
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      velocity: { x: 4, y: 0, z: 0 },
    };
    expect(sim.step(0.011, []).players[0]!.position.z).not.toBe(0);
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { x: 6, y: 1, z: 0 },
    };
    for (let i = 0; i < 8; i++) sim.step(0.011, []);
    expect(sim.snapshot.players[0]!.life).toBe('active');
  });
  it('tipper blocks steering on its contact surface and emits a tick on activation', () => {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(3)!,
      physics,
      false,
      [0, 0],
      () => 0,
      [contactProp('tipper', ['N:NOCONTROL'])],
    );
    sim.skipOpening();
    physics.marbles[0] = {
      ...physics.marbles[0]!,
      position: { ...physics.marbles[0]!.position, y: 1 },
    };
    sim.step(0.011, []);
    physics.lastForce = { x: 0, z: 0 };
    sim.step(0.011, [{ x: 1, z: 0, boost: false, agility: 1 }]);
    expect(physics.lastForce.x).toBe(0);
    let ticks = 0;
    for (let i = 0; i < 350; i++)
      ticks += sim
        .step(0.011, [])
        .events.filter(
          (e) => e.type === 'hamsterballSfx' && e.sound === 'PlatformTick',
        ).length;
    expect(ticks).toBeGreaterThan(0);
  });
});

it('accepts the Havok resting contact gap above tar without grabbing a marble in flight', () => {
  for (const gap of [0.015, 0.08]) {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      {
        ...makeMockWorld(),
        ...deathSurfaceFixture('solid', 'N:TARPIT'),
        limitMinY: -100,
      },
      getHamsterballCourse(3)!,
      physics,
      false,
    );
    sim.skipOpening();
    physics.marbles[0] = {
      position: { x: 0, y: gap, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
    expect(sim.step(0.011, []).players[0]!.life).toBe(
      gap < 0.03 ? 'melting' : 'active',
    );
  }
});

it('accelerates once on entering a Cascade bumper and fades its flash over twenty native updates', () => {
  const world = {
    ...makeMockWorld(),
    ...deathSurfaceFixture('solid', 'N:BUMPER1'),
  };
  const solidWorld = {
    ...world,
    batches: world.batches.map((b) => ({ ...b, noCollide: false })),
  };
  const physics = makeStubPhysics();
  const sim = createHamsterballSimulation(
    solidWorld,
    getHamsterballCourse(4)!,
    physics,
    false,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: -4, y: 2, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };

  const hit = sim.step(0.011, []);
  expect(hit.players[0]!.velocity).toEqual({ x: -16, y: 0, z: 0 });
  expect(hit.hamsterballBumperFlashes?.['N:BUMPER1']).toBe(1);
  expect(
    hit.events.some((e) => e.type === 'hamsterballSfx' && e.sound === 'Bumper'),
  ).toBe(true);
  const continued = sim.step(0.011, []);
  expect(
    continued.events.some(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'Bumper',
    ),
  ).toBe(false);
  for (let n = 0; n < 20; n++) sim.step(0.011, []);
  expect(sim.snapshot.hamsterballBumperFlashes?.['N:BUMPER1']).toBe(0);
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 20, y: 0, z: 0 },
  };
  sim.step(0.011, []);
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 0, y: 0, z: 0 },
  };
  expect(sim.step(0.011, []).hamsterballBumperFlashes?.['N:BUMPER1']).toBe(1);
  sim.reset();
  expect(sim.snapshot.hamsterballBumperFlashes?.['N:BUMPER1']).toBe(0);
});

it('adds the incoming time pool once and consumes centiseconds at the native cadence', () => {
  const world = makeMockWorld(),
    physics = makeStubPhysics();
  const sim = createHamsterballSimulation(
    world,
    { ...getHamsterballCourse(3)!, timerSeconds: 45 },
    physics,
    true,
    [0, 0],
    () => 0.5,
    [],
    [12.34, 4.56],
  );
  expect(sim.snapshot.players.map((p) => p.remainingTime)).toEqual([
    57.34, 49.56,
  ]);
  sim.skipOpening();
  for (let i = 0; i < 100; i++) sim.step(0.011, []);
  expect(sim.snapshot.players.map((p) => p.remainingTime)).toEqual([
    56.34, 48.56,
  ]);
  sim.reset();
  expect(sim.snapshot.players.map((p) => p.remainingTime)).toEqual([
    57.34, 49.56,
  ]);
});

it('captures one player in the Tower cup, carries them, emits native sounds once and resets cleanly', () => {
  const physics = makeStubPhysics(),
    kinematic: Array<[number, boolean]> = [];
  physics.setMarbleKinematic = (i: 0 | 1, on: boolean) => {
    kinematic.push([i, on]);
  };
  physics.setMarbleVelocity = (
    i: 0 | 1,
    v: { x: number; y: number; z: number },
  ) => {
    physics.marbles[i] = { ...physics.marbles[i]!, velocity: { ...v } };
  };
  const prop = {
    motion: 'towerCatapult' as const,
    origin: { x: 0, y: 0, z: 0 },
    world: {
      ...makeMockWorld(),
      ...deathSurfaceFixture('trigger', 'E:CATAPULTBOTTOM'),
    },
  };
  const sim = createHamsterballSimulation(
    makeMockWorld(),
    getHamsterballCourse(3)!,
    physics,
    true,
    [0, 0],
    () => 0.5,
    [prop],
  );
  sim.skipOpening();
  kinematic.length = 0;
  physics.marbles[0] = {
    position: { x: 0, y: 0.01, z: 0.6 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  physics.marbles[1] = {
    position: { x: 4, y: 1, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  const first = sim.step(0.011, []);
  expect(
    first.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'DropInShort',
    ),
  ).toHaveLength(1);
  expect(kinematic).toEqual([[0, true]]);
  const events = [...first.events];
  for (let i = 0; i < 50; i++) events.push(...sim.step(0.011, []).events);
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBe(0);
  for (let i = 0; i < 13; i++) events.push(...sim.step(0.011, []).events);
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBeCloseTo(-Math.PI / 4);
  expect(physics.marbles[0]!.velocity.y).toBeGreaterThan(27);
  expect(physics.marbles[0]!.velocity.z).toBeLessThan(-27);
  expect(
    events.filter((e) => e.type === 'hamsterballSfx' && e.sound === 'Catapult'),
  ).toHaveLength(1);
  expect(kinematic).toContainEqual([0, false]);
  expect(physics.marbles[1]!.position.x).toBe(4);
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBe(0);
});

it('lets player two open the Tower gate once and restores the upright gate on reset', () => {
  const fixture = deathSurfaceFixture('trigger', 'E:OPENSESAME');
  const world = { ...makeMockWorld(), ...fixture };
  const physics = makeStubPhysics();
  const prop = {
    motion: 'towerDrawbridge' as const,
    origin: { x: 30, y: 0, z: 0 },
    world: { ...makeMockWorld(), ...deathSurfaceFixture('solid', '') },
  };
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(5)!,
    physics,
    true,
    [0, 0],
    () => 0,
    [prop],
  );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 4, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  physics.marbles[1] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBeCloseTo(Math.PI / 2);
  const sounds: string[] = [];
  for (let i = 0; i < 60; i++)
    for (const e of sim.step(0.011, []).events)
      if (e.type === 'hamsterballSfx') sounds.push(e.sound);
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBe(0);
  expect(sounds.filter((s) => s === 'BridgeSlam')).toHaveLength(1);
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles?.[0]).toBeCloseTo(Math.PI / 2);
});
it('opens the two Tower leaves together for player two, refreshes contact and closes after departure', () => {
  const world = makeMockWorld(),
    physics = makeStubPhysics();
  const fixture = deathSurfaceFixture('solid', 'N:TRAPDOOR');
  const door = {
    ...makeMockWorld(),
    ...fixture,
    batches: fixture.batches.map((b) => ({ ...b, noCollide: false })),
  };
  const props = [
    {
      motion: 'towerTrapdoor' as const,
      origin: { x: 0, y: 0, z: 0 },
      world: door,
    },
    {
      motion: 'towerTrapdoorReverse' as const,
      origin: { x: 0, y: 0, z: 0 },
      world: door,
    },
  ];
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(5)!,
    physics,
    true,
    [0, 0],
    () => 0,
    props,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 4, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  physics.marbles[1] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  const sounds: string[] = [];
  for (let i = 0; i < 30; i++)
    for (const e of sim.step(0.011, []).events)
      if (e.type === 'hamsterballSfx') sounds.push(e.sound);
  expect(sim.snapshot.hamsterballPropAngles![0]).toBeGreaterThan(0.1);
  expect(sim.snapshot.hamsterballPropAngles![1]).toBe(
    -sim.snapshot.hamsterballPropAngles![0]!,
  );
  expect(sounds.filter((s) => s === 'Trapdoor')).toHaveLength(1);
  physics.marbles[1] = {
    ...physics.marbles[1]!,
    position: { ...physics.marbles[1]!.position, x: 5 },
  };
  for (let i = 0; i < 100; i++) sim.step(0.011, []);
  expect(sim.snapshot.hamsterballPropAngles).toEqual([0, -0]);
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles).toEqual([0, 0]);
});

it('activates the three Tower maces together, preserves the middle offset and resets them', () => {
  const fixture = deathSurfaceFixture('trigger', 'E:MACETRIGGER');
  const world = {
    ...makeMockWorld(),
    ...fixture,
    markers: [
      {
        name: 'MACE01',
        position: { x: 30, y: 0, z: 1 },
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      },
    ],
  };
  const props = [0, 1, 2].map((z) => ({
    motion: 'towerMace' as const,
    origin: { x: 30, y: 0, z },
    world: makeMockWorld(),
  }));
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(5)!,
      physics,
      false,
      [0, 0],
      () => 0,
      props,
    );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  const initial = sim.snapshot.hamsterballPropAngles!;
  expect(initial[0]).toBeCloseTo(Math.PI / 2);
  expect(initial[1]).toBeCloseTo((10 * Math.PI) / 180);
  const sounds: string[] = [];
  for (let i = 0; i < 60; i++)
    for (const e of sim.step(0.011, []).events)
      if (e.type === 'hamsterballSfx') sounds.push(e.sound);
  expect(sim.snapshot.hamsterballPropAngles![0]).toBeCloseTo(
    (10 * Math.PI) / 180,
  );
  expect(sim.snapshot.hamsterballPropAngles![1]).toBeGreaterThan(
    (10 * Math.PI) / 180,
  );
  expect(sounds.filter((s) => s === 'Clink')).toHaveLength(2);
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles).toEqual(initial);
});
it('shatters a marble touching a dangerous Tower mace exactly once before respawn', () => {
  const fixture = deathSurfaceFixture('solid', '');
  const prop = {
    motion: 'towerMace' as const,
    origin: { x: 0, y: 0, z: 0 },
    world: {
      ...makeMockWorld(),
      ...fixture,
      batches: fixture.batches.map((b) => ({ ...b, noCollide: false })),
    },
  };
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(5)!,
      physics,
      false,
      [0, 0],
      () => 0,
      [prop],
    );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  expect(
    sim.step(0.011, []).events.filter((e) => e.type === 'shatter'),
  ).toHaveLength(1);
  expect(sim.snapshot.players[0]!.life).toBe('shattered');
  expect(
    sim.step(0.011, []).events.filter((e) => e.type === 'shatter'),
  ).toHaveLength(0);
});

it('lets player two hold Chomper open with BITE, resumes the native chomp after departure and resets', () => {
  const fixture = deathSurfaceFixture('trigger', 'E:BITE');
  const world = {
    ...makeMockWorld(),
    ...fixture,
    markers: [
      {
        name: 'CHOMPER',
        position: { x: 1, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      },
    ],
  };
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(5)!,
      physics,
      true,
      [0, 0],
      () => 0,
    );
  const initial = sim.snapshot.hamsterballChomper;
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 4, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  physics.marbles[1] = {
    position: { x: 0, y: 0.01, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  const events: string[] = [];
  for (let i = 0; i < 120; i++) {
    const snap = sim.step(0.011, []);
    expect(snap.hamsterballChomper!.angle).toBeCloseTo((-25 * Math.PI) / 180);
    for (const e of snap.events)
      if (e.type === 'hamsterballSfx') events.push(e.sound);
  }
  expect(events).not.toContain('Chomp');
  physics.marbles[1] = {
    ...physics.marbles[1]!,
    position: { x: 4, y: 0, z: 0 },
  };
  for (let i = 0; i < 30; i++)
    for (const e of sim.step(0.011, []).events)
      if (e.type === 'hamsterballSfx') events.push(e.sound);
  expect(events.filter((e) => e === 'Chomp')).toHaveLength(1);
  expect(sim.snapshot.hamsterballChomper!.angle).toBe(-0);
  sim.reset();
  expect(sim.snapshot.hamsterballChomper).toEqual(initial);
});
it('does not add Chomper to courses without the original marker', () => {
  const sim = createHamsterballSimulation(
    { ...makeMockWorld(), ...deathSurfaceFixture('trigger', 'E:BITE') },
    getHamsterballCourse(3)!,
    makeStubPhysics(),
    false,
  );
  sim.skipOpening();
  expect(sim.step(1, []).hamsterballChomper).toBeUndefined();
});

it('filters Tower checkpoints by the active player’s A/B switch and resets the group', () => {
  const fixture = deathSurfaceFixture('trigger', 'E:SAFESWITCH(A)'),
    a = { x: 6, y: 0, z: 0 },
    b = { x: 0, y: 0, z: 0 };
  const world = {
    ...makeMockWorld(),
    ...fixture,
    safeSpots: [b, a],
    markers: [
      {
        name: 'SAFESPOT(A)',
        position: a,
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      },
      {
        name: 'SAFESPOT(B)',
        position: b,
        rotation: { x: 0, y: 0, z: 0 },
        materials: [],
      },
    ],
  };
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(5)!,
      physics,
      true,
    );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    impactSpeed: 0,
  };
  physics.marbles[1] = {
    ...physics.marbles[0]!,
    position: { x: 3, y: 0, z: 0 },
  };
  sim.step(0.011, []);
  expect(sim.snapshot.players[0]!.lastSafe).toEqual(a);
  // The second player never touched A and remains free to use the nearer B point.
  physics.marbles[1] = {
    ...physics.marbles[1]!,
    position: { x: 0, y: 0, z: 3 },
  };
  sim.step(0.011, []);
  expect(sim.snapshot.players[1]!.lastSafe).toEqual(b);
  sim.reset();
  expect(sim.snapshot.players[0]!.lastSafe.x).toBe(-1);
});
it('awards Tower ONCE5000 separately for both players and does not repeat while contact persists', () => {
  const world = {
    ...makeMockWorld(),
    ...deathSurfaceFixture(
      'trigger',
      'E:ACTION<ONCE>TRUE</ONCE><SCORE>5000</SCORE>',
    ),
  };
  const physics = makeStubPhysics(),
    sim = createHamsterballSimulation(
      world,
      { ...getHamsterballCourse(5)!, difficulty: 'normal' },
      physics,
      true,
    );
  sim.skipOpening();
  for (const i of [0, 1])
    physics.marbles[i] = {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      impactSpeed: 0,
    };
  for (let i = 0; i < 20; i++) sim.step(0.011, []);
  expect(sim.snapshot.players.map((p) => p.score)).toEqual([5000, 5000]);
  expect(sim.snapshot.players[0]!.scoreAward!.points).toBe(5000);
});
it('applies the original Tower trajectory and jump control window without inventing vertical velocity', () => {
  const fixture = deathSurfaceFixture('trigger', 'E:TRAJECTORY<X>5</X>');
  const world = {
    ...makeMockWorld(),
    ...fixture,
    batches: [...fixture.batches, { ...fixture.batches[0]!, name: 'E:JUMP' }],
  };
  const physics = makeStubPhysics();
  physics.setMarbleVelocity = (i, v) => {
    physics.marbles[i] = { ...physics.marbles[i]!, velocity: v };
  };
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(5)!,
    physics,
    false,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 7, z: 3 },
    grounded: true,
    impactSpeed: 0,
  };
  const sounds: string[] = [];
  for (let i = 0; i < 21; i++)
    for (const e of sim.step(0.011, []).events)
      if (e.type === 'hamsterballSfx') sounds.push(e.sound);
  expect(physics.marbles[0]!.velocity.x).toBeCloseTo((5 * 0.025) / 0.011);
  expect(physics.marbles[0]!.velocity.y).toBe(0);
  expect(physics.marbles[0]!.velocity.z).toBe(0);
  expect(sounds.filter((s) => s === 'Fwing')).toHaveLength(3);
});

for (const player of [0, 1] as const)
  it(`grows player${player + 1} back at the safe spot after a void fall before returning control`, () => {
    const physics = makeStubPhysics();
    const sim = createHamsterballSimulation(
      makeMockWorld(),
      getHamsterballCourse(5)!,
      physics,
      true,
    );
    sim.skipOpening();
    sim.setTimerFrozen(true);
    physics.marbles[player] = {
      position: { x: 0, y: -8, z: 0 },
      velocity: { x: 0, y: -10, z: 0 },
      grounded: false,
      impactSpeed: 0,
    };
    expect(sim.step(0.011, []).players[player]!.life).toBe('falling');
    let respawns = 0;
    for (let i = 0; i < 80; i++) {
      const snap = sim.step(0.011, []);
      respawns += snap.events.filter(
        (e) => e.type === 'respawn' && e.player === player + 1,
      ).length;
      if (snap.players[player]!.life === 'respawning') break;
    }
    expect(respawns).toBe(1);
    expect(sim.snapshot.players[player]!.hamsterballRespawnScale).toBe(0);
    const start = sim.snapshot.players[player]!.position;
    physics.lastForce.x = 0;
    const inputs =
      player === 0
        ? [{ x: 1, z: 0 }]
        : [
            { x: 0, z: 0 },
            { x: 1, z: 0 },
          ];
    let half = 0;
    for (let i = 0; i < 100; i++) {
      const snap = sim.step(0.011, inputs);
      expect(snap.players[player]!.life).toBe('respawning');
      expect(snap.players[player]!.position).toEqual(start);
      if (i === 49) half = snap.players[player]!.hamsterballRespawnScale!;
    }
    expect(physics.lastForce.x).toBe(0);
    expect(half).toBeCloseTo(0.5);
    const done = sim.step(0.011, inputs);
    expect(done.players[player]!.life).toBe('active');
    expect(done.players[player]!.hamsterballRespawnScale).toBe(1);
    sim.step(0.011, inputs);
    expect(physics.lastForce.x).toBeGreaterThan(0);
    sim.reset();
    expect(sim.snapshot.players[player]!.hamsterballRespawnScale).toBe(1);
  });

it('starts all four Tower Arena maces autonomously, staggers the second and resets the complete cycle', () => {
  const physics = makeStubPhysics(),
    world = makeMockWorld();
  const props = [0, 1, 2, 3].map((z) => ({
    motion: 'towerMace' as const,
    origin: { x: 50, y: 0, z },
    world,
  }));
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(102)!,
    physics,
    true,
    [0, 0],
    () => 0,
    props,
  );
  const start = [...sim.snapshot.hamsterballPropAngles!];
  expect(start.map((v) => Math.round((v * 180) / Math.PI))).toEqual([
    90, 10, 90, 90,
  ]);
  sim.skipOpening();
  const sounds: string[] = [];
  for (let n = 0; n < 60; n++)
    for (const event of sim.step(0.011, []).events)
      if (event.type === 'hamsterballSfx') sounds.push(event.sound);
  expect(sim.snapshot.hamsterballPropAngles![0]).toBeCloseTo(
    (10 * Math.PI) / 180,
  );
  expect(sim.snapshot.hamsterballPropAngles![1]).toBeGreaterThan(start[1]!);
  expect(sounds.filter((s) => s === 'Clink')).toHaveLength(3);
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles).toEqual(start);
});

for (const distance of [0, 2, 2.01])
  it(`applies Tower Arena's BREAKER only at impact and within80source units (${distance})`, () => {
    const world = makeMockWorld(),
      physics = makeStubPhysics();
    const breaker = {
      name: 'BREAKER',
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      materials: [],
    };
    const prop = {
      motion: 'towerMace' as const,
      origin: { x: distance, y: 1.35, z: 0 },
      world: {
        ...world,
        positions: new Float32Array(0),
        batches: [],
        markers: [breaker],
      },
    };
    const sim = createHamsterballSimulation(
      world,
      getHamsterballCourse(102)!,
      physics,
      false,
      [0, 0],
      () => 0,
      [prop],
    );
    sim.skipOpening();
    for (let tick = 0; tick < 52; tick++)
      expect(sim.step(0.011, []).players[0]!.life).toBe('active');
    expect(sim.step(0.011, []).players[0]!.life).toBe(
      distance === 0 ? 'shattered' : 'active',
    );
  });

it('carries each Up Race passenger vertically without borrowing the other player position or adding launch velocity', () => {
  const world = {
    ...makeMockWorld(),
    spawn2P: [
      { x: 0, y: 0, z: 0 },
      { x: 2.01, y: 0, z: 0 },
    ] as const,
  };
  const physics = makeStubPhysics();
  const heights: number[] = [];
  const backend = {
    ...physics,
    setHamsterballPropHeight(_index: number, height: number) {
      heights.push(height);
    },
  };
  const prop = {
    motion: 'upLifter' as const,
    origin: { x: 0, y: 0, z: 0 },
    lifterTravelSource: 150,
    world: makeMockWorld(),
  };
  const sim = createHamsterballSimulation(
    world,
    HAMSTERBALL_UP_RACE,
    backend,
    true,
    [0, 0],
    () => 0,
    [prop],
  );
  sim.skipOpening();
  const start = sim.snapshot.players.map((p) => ({ ...p.position }));
  const events: string[] = [];
  for (let tick = 0; tick < 110; tick++)
    for (const event of sim.step(0.011, []).events)
      if (event.type === 'hamsterballSfx') events.push(event.sound);
  expect(sim.snapshot.hamsterballPropHeights).toEqual([3.75]);
  expect(sim.snapshot.players[0]!.position.y - start[0]!.y).toBeCloseTo(3.75);
  expect(sim.snapshot.players[1]!.position).toEqual(start[1]);
  expect(sim.snapshot.players[0]!.velocity.y).toBe(0);
  expect(events.filter((s) => s === 'GearClank')).toHaveLength(3);
  for (let tick = 110; tick < 185; tick++)
    for (const event of sim.step(0.011, []).events)
      if (event.type === 'hamsterballSfx') events.push(event.sound);
  expect(sim.snapshot.hamsterballPropHeights).toEqual([0]);
  expect(sim.snapshot.players[0]!.position.y).toBeCloseTo(start[0]!.y);
  expect(events.filter((s) => s === 'BridgeSlam')).toHaveLength(1);
  sim.reset();
  expect(sim.snapshot.hamsterballPropHeights).toEqual([0]);
  expect(heights.at(-1)).toBe(0);
});

it('presses only the bonus top, awards the first player once, defers timeout, and resets the button', () => {
  const world = makeMockWorld();
  const top = {
    ...world,
    positions: new Float32Array([-1, 1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1]),
    batches: [
      {
        name: 'N:EXTRATIME',
        indices: [0, 1, 2, 0, 2, 3],
        material: {
          diffuse: { r: 1, g: 1, b: 1, a: 1 },
          ambient: { r: 1, g: 1, b: 1, a: 1 },
          specular: { r: 1, g: 1, b: 1, a: 1 },
          emissive: { r: 1, g: 1, b: 1, a: 1 },
          power: 0,
          flags: 0,
          textures: [],
        },
        kind: 'solid' as const,
        noCollide: false,
        noShadow: false,
      },
    ],
  };
  const physics = makeStubPhysics();
  const heights: number[] = [];
  const sim = createHamsterballSimulation(
    world,
    { ...HAMSTERBALL_UP_RACE, timerSeconds: 0.1 },
    {
      ...physics,
      setHamsterballPropHeight: (_i: number, y: number) => heights.push(y),
    },
    true,
    [0, 0],
    () => 0.5,
    [{ world: top, origin: { x: 0, y: 0, z: 0 }, motion: 'upTimeButton' }],
  );
  sim.skipOpening();
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 0, y: -0.5, z: 0 },
  };
  physics.marbles[1] = { ...physics.marbles[0]! };
  expect(
    sim
      .step(0.011, [])
      .events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'buzzbonus',
      ),
  ).toHaveLength(0);
  for (let i = 0; i < 2; i++)
    physics.marbles[i] = {
      ...physics.marbles[i]!,
      position: { x: 0, y: 0.99, z: 0 },
    };
  const pressed = sim.step(0.011, []);
  expect(
    pressed.events.flatMap((e) =>
      e.type === 'hamsterballSfx' && e.sound === 'buzzbonus' ? [e.player] : [],
    ),
  ).toEqual([1]);
  expect(pressed.hamsterballPropHeights).toEqual([-0.5]);
  expect(pressed.players.map((p) => p.timeBonusTimer > 0)).toEqual([
    true,
    false,
  ]);
  let snap = pressed;
  for (let i = 0; i < 100; i++) snap = sim.step(0.011, []);
  expect(snap.phase).toBe('playing');
  expect(snap.players[0]!.remainingTime).toBe(0);
  for (let i = 0; i < 100; i++) {
    snap = sim.step(0.011, []);
    expect(
      snap.events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'buzzbonus',
      ),
    ).toHaveLength(0);
  }
  expect(snap.players[0]!.remainingTime).toBeCloseTo(3.08);
  expect(snap.players[1]!.remainingTime).toBe(0);
  expect(heights).toContain(-0.5);
  sim.reset();
  expect(sim.snapshot.hamsterballPropHeights).toEqual([0]);
  expect(sim.snapshot.players.map((p) => p.timeBonusTimer)).toEqual([0, 0]);
  sim.skipOpening();
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 0, y: 0.99, z: 0 },
  };
  expect(
    sim
      .step(0.011, [])
      .events.some(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'buzzbonus',
      ),
  ).toBe(true);
});

it('spins enrolled cylinder passengers without anchoring them, then launches both horizontally and resets', () => {
  const base = makeMockWorld();
  const color = { r: 1, g: 1, b: 1, a: 1 };
  const model: ParsedMeshWorld = {
    ...base,
    positions: new Float32Array([-2, 0, -2, 2, 0, -2, 0, 0, 2]),
    batches: [
      {
        name: 'N:SPEEDCYLINDER',
        kind: 'solid',
        noCollide: false,
        noShadow: false,
        indices: [0, 1, 2],
        material: {
          diffuse: color,
          ambient: color,
          specular: color,
          emissive: color,
          flags: 0,
          power: 0,
          textures: [],
        },
      },
    ],
  };
  const physics = makeStubPhysics();
  const launches: Array<{ index: number; x: number; y: number; z: number }> =
    [];
  const sim = createHamsterballSimulation(
    base,
    HAMSTERBALL_UP_RACE,
    {
      ...physics,
      setMarbleVelocity(index: 0 | 1, v: { x: number; y: number; z: number }) {
        launches.push({ index, ...v });
        physics.marbles[index] = {
          ...physics.marbles[index]!,
          velocity: { ...v },
        };
      },
    },
    true,
    [0, 0],
    () => 0.5,
    [
      {
        world: model,
        origin: { x: 0, y: 0, z: 0 },
        motion: 'upSpeedCylinder',
        cylinderHeadingDegrees: 269,
      },
    ],
  );
  sim.skipOpening();
  sim.setTimerFrozen(true);
  for (let i = 0; i < 2; i++)
    physics.marbles[i] = {
      ...physics.marbles[i]!,
      position: { x: 0, y: 0, z: 0 },
    };
  expect(
    sim
      .step(0.011, [])
      .events.filter(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'SpeedCylinder',
      ),
  ).toHaveLength(1);
  for (let i = 0; i < 2; i++)
    physics.marbles[i] = {
      ...physics.marbles[i]!,
      position: { x: 5 + i, y: 0, z: 0 },
    };
  let snap = sim.snapshot;
  for (let n = 0; n < 175; n++) snap = sim.step(0.011, []);
  expect(snap.players.map((p) => p.position.x)).toEqual([5, 6]);
  expect(
    snap.players.every((p) => Math.abs(p.hamsterballShellRotation!.z) > 0.01),
  ).toBe(true);
  expect(launches).toHaveLength(0);
  snap = sim.step(0.011, []);
  expect(
    snap.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'explode',
    ),
  ).toHaveLength(1);
  expect(launches).toHaveLength(2);
  for (const launch of launches) {
    expect(launch.x).toBeLessThan(-147);
    expect(launch.y).toBe(0);
    expect(launch.z).toBe(0);
  }
  sim.reset();
  expect(sim.snapshot.hamsterballPropAngles).toEqual([0]);
  expect(
    sim.snapshot.players.every((p) => p.hamsterballShellRotation!.w === 1),
  ).toBe(true);
});

it('reserves an intake for one player, hides only that player and cancels transit on reset', () => {
  const base = makeMockWorld();
  const marker = (name: string, x: number, y: number) => ({
    name,
    position: { x, y, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    materials: [],
  });
  const world = {
    ...base,
    goalBounds: null,
    markers: [
      marker('VAC-IN', 0, 1),
      marker('VAC-OUT', 5, 5),
      marker('VAC-VEC', 6, 5),
    ],
  };
  const physics = makeStubPhysics();
  const sim = createHamsterballSimulation(
    world,
    HAMSTERBALL_UP_RACE,
    physics,
    true,
  );
  sim.skipOpening();
  for (let i = 0; i < 2; i++)
    physics.marbles[i] = {
      ...physics.marbles[i]!,
      position: { x: 0, y: 1, z: 0 },
    };
  const first = sim.step(0.011, []);
  expect(
    first.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'Vac-o-sux',
    ),
  ).toHaveLength(1);
  expect(first.players.map((p) => p.suctionVacuumIndex)).toEqual([
    0,
    undefined,
  ]);
  let snap = first;
  for (let i = 0; i < 80; i++) snap = sim.step(0.011, []);
  expect(snap.players.map((p) => p.pipeHidden)).toEqual([true, false]);
  expect(snap.players[0]!.life).toBe('suctioned');
  sim.reset();
  expect(sim.snapshot.players.map((p) => p.pipeHidden)).toEqual([false, false]);
  expect(sim.snapshot.players.map((p) => p.suctionVacuumIndex)).toEqual([
    undefined,
    undefined,
  ]);
  sim.skipOpening();
  for (let i = 0; i < 2; i++)
    physics.marbles[i] = {
      ...physics.marbles[i]!,
      position: { x: 0, y: 1, z: 0 },
    };
  expect(
    sim
      .step(0.011, [])
      .events.some(
        (e) => e.type === 'hamsterballSfx' && e.sound === 'Vac-o-sux',
      ),
  ).toBe(true);
});

it('orders crossed inertia planes by travel, independently of mesh order, and resets the cap', () => {
  const base = makeMockWorld();
  const surface = deathSurfaceFixture('trigger', 'E:HELPINERTIA');
  const world: ParsedMeshWorld = {
    ...base,
    goalBounds: null,
    positions: new Float32Array([
      4, -10, -10, 4, 10, -10, 4, 10, 10, 4, -10, 10, 2, -10, -10, 2, 10, -10,
      2, 10, 10, 2, -10, 10,
    ]),
    batches: [
      surface.batches[0]!,
      {
        ...surface.batches[0]!,
        name: 'E:UNHELPINERTIA',
        indices: [4, 5, 6, 4, 6, 7],
      },
    ],
  };
  const physics = makeStubPhysics(),
    caps: number[] = [];
  const sim = createHamsterballSimulation(
    world,
    HAMSTERBALL_UP_RACE,
    {
      ...physics,
      setHamsterballInertia(_i, cap) {
        caps.push(cap);
      },
    },
    false,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 6, y: 1, z: 0 },
  };
  sim.step(0.011, []);
  expect(caps).toEqual([5, 2.5]);
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 0, y: 1, z: 0 },
  };
  sim.step(0.011, []);
  expect(caps).toEqual([5, 2.5, 5]);
  sim.reset();
  expect(caps.at(-1)).toBe(5);
});

it('Expert bell credits five seconds through the native delayed transfer and resets its notice', () => {
  const physics = makeStubPhysics();
  const world = {
    ...emptyWorldFixture(),
    ...deathSurfaceFixture('trigger', 'E:BELL'),
  };
  const sim = createHamsterballSimulation(
    world,
    getHamsterballCourse(8)!,
    physics,
    false,
  );
  sim.skipOpening();
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 0, y: 0, z: 0 },
  };
  const bell = sim.step(0.011, []);
  expect(
    bell.events.filter(
      (e) => e.type === 'hamsterballSfx' && e.sound === 'Bell',
    ),
  ).toHaveLength(1);
  expect(bell.players[0]!.timeBonusTimer).toBeGreaterThan(0);
  physics.marbles[0] = {
    ...physics.marbles[0]!,
    position: { x: 10, y: 0, z: 10 },
  };
  for (let i = 0; i < 200; i++) sim.step(0.011, []);
  expect(sim.snapshot.players[0]!.remainingTime).toBeCloseTo(32.99);
  sim.reset();
  expect(sim.snapshot.players[0]!.timeBonusTimer).toBe(0);
});
