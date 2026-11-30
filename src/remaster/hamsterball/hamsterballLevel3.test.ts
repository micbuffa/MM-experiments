import { describe, expect, it } from 'vitest';
import {
  createLevel3Actors,
  createTipperState,
  stepTipper,
  tipperPoseAt,
  level3PropAngle,
  hamsterballSoundGain,
  swirlStep,
  touchesLevel3Prop,
} from './hamsterballLevel3';
import { deathSurfaceFixture } from './hamsterballTestFixtures';
import type { ParsedMeshWorld } from './parseMeshWorld';
const point = { x: 0, y: 0, z: 0 };
const marker = (name: string) => ({
  name,
  position: point,
  rotation: point,
  materials: [],
});
describe('Dizzy Race native mechanisms', () => {
  it('matches angles executed by the isolated x86 tipper routine', () => {
    const state = createTipperState(() => 0);
    expect(stepTipper(state, () => 0)).toBe(true);
    for (let n = 1; n <= 24; n++) {
      stepTipper(state, () => 0);
      const expected: Record<number, number> = {
        1: 1.0499999523162842,
        2: 2.1524999141693115,
        10: 13.206787109375,
        20: 34.7192497253418,
        24: 45,
      };
      if (expected[n] !== undefined) expect(state.angle).toBe(expected[n]);
    }
    expect(state.stage).toBe(2);
    for (let n = 0; n < 99; n++) stepTipper(state, () => 0);
    expect(state.stage).toBe(2);
    stepTipper(state, () => 0);
    expect(state.stage).toBe(3);
    stepTipper(state, () => 0);
    expect(state.angle).toBe(38.25);
    stepTipper(state, () => 0);
    expect(state.angle).toBe(32.51250076293945);
    for (let n = 0; n < 50; n++) stepTipper(state, () => 0);
    expect(state.stage).toBe(0);
    expect(state.angle).toBe(0);
    expect(state.wait).toBeGreaterThan(0);
    expect(createTipperState(() => 0.99).wait).toBe(99);
  });
  it('shares seekable prop poses and the half-degree rates, without advancing on reset', () => {
    expect(level3PropAngle('swirl', 0.011)).toBeCloseTo(Math.PI / 360);
    expect(level3PropAngle('waterwheel', 0.022)).toBeCloseTo(-Math.PI / 180);
    expect(level3PropAngle('static', 1)).toBe(0);
    expect(tipperPoseAt(-1, 0)).toEqual({ angle: 0, lastStart: -1 });
    expect(level3PropAngle('tipper', 1.2, 0)).toBeGreaterThan(0);
    expect(tipperPoseAt(8, 0)).toEqual(tipperPoseAt(8, 0));
  });
  it('uses native closest-player attenuation rather than arbitrary sound distance', () => {
    expect(hamsterballSoundGain(point, [])).toBe(0);
    expect(hamsterballSoundGain(point, [{ x: 200, y: 0, z: 0 }, point])).toBe(
      1,
    );
    expect(hamsterballSoundGain(point, [{ x: 75, y: 0, z: 0 }])).toBe(0.5);
    expect(hamsterballSoundGain(point, [{ x: 150, y: 0, z: 0 }])).toBe(0);
  });
  it('rotates a supported ball and preserves speed while recording its native release cap', () => {
    const state = swirlStep(
      { x: 4, y: 2, z: 0 },
      { x: 2, y: 0, z: 0 },
      point,
      0.011,
    );
    expect(Math.hypot(state.position.x, state.position.z)).toBeCloseTo(4);
    expect(state.position.z).toBeLessThan(0);
    expect(state.position.y).toBe(2);
    expect(Math.hypot(state.velocity.x, state.velocity.z)).toBeCloseTo(2);
    expect(state.releaseSpeed).toBeGreaterThan(0);
    expect(swirlStep(point, point, point, 0.011).velocity).toEqual(point);
  });
  it('contacts original prop triangles in rotated local coordinates and excludes unrelated groups', () => {
    const fixture = deathSurfaceFixture('solid', 'N:SWIRL'),
      world = { ...fixture } as ParsedMeshWorld;
    const prop = {
      world: {
        ...world,
        batches: world.batches.map((batch) => ({ ...batch, noCollide: false })),
      },
      origin: point,
      motion: 'swirl' as const,
      yaw: Math.PI / 2,
    };
    expect(
      touchesLevel3Prop({ x: 0, y: 0.1, z: 0 }, 0.2, prop, 1, 0, 'N:SWIRL'),
    ).toBe(true);
    expect(
      touchesLevel3Prop({ x: 0, y: 3, z: 0 }, 0.2, prop, 1, 0, 'N:SWIRL'),
    ).toBe(false);
    expect(touchesLevel3Prop(point, 0.2, prop, 1, 0, 'N:OTHER')).toBe(false);
    for (const motion of ['tipper', 'waterwheel'] as const)
      expect(
        touchesLevel3Prop(point, 0.2, { ...prop, motion }, 0, 0, 'N:SWIRL'),
      ).toBe(true);
  });
  it('animates the native gluebie squash/orbit, slows on touch and resets deterministically', () => {
    const actors = createLevel3Actors(
      { markers: [marker('Gluebie08')] },
      () => 0.5,
    );
    const initial = actors.snapshot()[0]!;
    expect(initial.kind).toBe('gluebie');
    expect(initial.radius).toBe(1.305);
    expect(initial.scale.y).toBe(0.75 * 0.87);
    actors.touch(0);
    actors.touch(999);
    actors.step(0.033);
    expect(actors.snapshot()[0]!.scale).toEqual(initial.scale);
    actors.step(0.5);
    expect(actors.snapshot()[0]!.scale.y).not.toBe(initial.scale.y);
    expect(actors.snapshot()[0]!.position).not.toEqual(initial.position);
    actors.reset();
    expect(actors.snapshot()[0]).toEqual(initial);
    const empty = createLevel3Actors({ markers: [] }, () => 0);
    expect(empty.step(0.1)).toEqual([]);
    expect(empty.snapshot()).toEqual([]);
  });
  it('spawns and raises tar bubbles, then pops once after their native delayed lifetime', () => {
    let calls = 0;
    const random = () => {
      calls++;
      return calls === 1 ? 0.5 : 0;
    };
    const actors = createLevel3Actors(
      { markers: [marker('TarBubble')] },
      random,
    );
    actors.step(0.011);
    const bubble = actors.snapshot()[0]!;
    expect(bubble.kind).toBe('tarBubble');
    expect(bubble.scale.x).toBe(0.35);
    expect(bubble.position.y).toBeCloseTo(-(25 * 0.95 + 15) * 0.025);
    const events = actors.step(2);
    expect(events).toHaveLength(1);
    expect(events[0]!.sound).toBe('bubble1');
    expect(actors.snapshot()).toEqual([]);
  });
});

it('raises the original tar sign once on approach, with native depth decay and reset', () => {
  const actors = createLevel3Actors(
    { markers: [marker('SIGN-TARPIT')] },
    () => 0,
  );
  expect(actors.snapshot()).toEqual([]);
  expect(actors.step(0.011, [{ x: 15, y: 0, z: 0 }])).toEqual([]);
  expect(actors.step(0.011, [{ x: 0, y: 5, z: 0 }])).toEqual([]);
  expect(
    actors.step(0.011, [{ x: 14.9, y: 4.9, z: 0 }]).map((e) => e.sound),
  ).toEqual(['Popup']);
  expect(actors.snapshot()[0]!.position.y).toBe(-7.5);
  expect(actors.step(0.011, [{ x: 0, y: 0, z: 0 }])).toEqual([]);
  expect(actors.snapshot()[0]!.position.y).toBeCloseTo(-7.5 * 0.85);
  actors.step(1);
  expect(actors.snapshot()[0]!.position.y).toBe(0);
  actors.reset();
  expect(actors.snapshot()).toEqual([]);
});
it('emits rising bubbles around a sinking sphere at the tar surface, then pops', () => {
  const actors = createLevel3Actors({ markers: [] }, () => 0.1);
  actors.step(0.011, [], [{ x: 10, y: 2, z: 20, radius: 0.675 }]);
  const bubble = actors.snapshot()[0]!;
  expect(bubble.kind).toBe('tarBubble');
  expect(bubble.position.y).toBeCloseTo(2 - (25 * 0.95 + 15) * 0.025);
  expect(
    Math.hypot(bubble.position.x - 10, bubble.position.z - 20),
  ).toBeCloseTo(0.65);
  expect(bubble.scale.x).toBe(0.35);

  expect(actors.step(2).map((e) => e.sound)).toEqual(['bubble1']);
  expect(actors.snapshot()).toEqual([]);
  const sequence = [0.1, 0, 0.1, 0, 0.1, 0, 0.1, 0];
  let i = 0;
  const centered = createLevel3Actors(
    { markers: [] },
    () => sequence[i++ % sequence.length]!,
  );
  centered.step(0.011, [], [{ x: 0, y: 0, z: 0, radius: 0.675 }]);
  expect(centered.snapshot()[0]!.position.x).toBe(0);
  expect(centered.snapshot()[0]!.position.z).toBe(0);
});
