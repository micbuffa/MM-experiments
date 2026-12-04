import arenaEvidence from '../../../third_party/hamsterball-expert-arena-evidence.json';
import { expect, it } from 'vitest';
import {
  initialExpertFan,
  stepExpertFan,
  expertFanForce,
  expertFanContains,
  initialExpertBridge,
  triggerExpertBridge,
  stepExpertBridge,
  initialExpertSaw,
  stepExpertSaw,
  parseExpertTrigger,
  initialExpertHammer,
  startExpertHammer,
  stepExpertHammer,
} from './hamsterballExpertMechanics';

it('fans sleep until activation, retain their native slow cap and spin down independently', () => {
  const fan = initialExpertFan(true, 90);
  stepExpertFan(fan, false);
  expect(fan.angle).toBe(90);
  fan.sleeping = false;
  fan.stopped = false;
  for (let i = 0; i < 500; i++) stepExpertFan(fan, true);
  expect(fan.speed).toBe(8);
  expect(fan.depth).toBe(0);
  for (let i = 0; i < 500; i++) stepExpertFan(fan, false);
  expect(fan.speed).toBeGreaterThanOrEqual(31);
  expect(fan.speed).toBeLessThanOrEqual(61);
  fan.stopped = true;
  for (let i = 0; i < 1500; i++) stepExpertFan(fan, false);
  expect(fan.sleeping).toBe(true);
  expect(fan.speed).toBe(0);
  expect(fan.depth).toBe(500);
});
it('fans apply native axis falloff, variants and Frenzied spin gain', () => {
  expect(expertFanForce(201, false, false, 31, false)).toBe(0);
  expect(expertFanForce(200, false, false, 31, false)).toBe(0);
  expect(expertFanForce(0, false, false, 31, false)).toBe(3.25);
  expect(expertFanForce(60, false, false, 31, false)).toBe(3.25);
  expect(expertFanForce(130, false, false, 31, false)).toBeCloseTo(1.625);
  expect(expertFanForce(60, true, true, 31, false)).toBeCloseTo(
    3.25 * 0.75 * 1.9,
  );
  expect(expertFanForce(60, false, false, 0, true)).toBe(0);
  expect(expertFanForce(60, false, false, 31, true)).toBeCloseTo(3.25 * 2.75);
  expect(expertFanForce(60, false, false, 61, true)).toBeCloseTo(3.25 * 2.75);
});
it('a cut bridge waits50 updates, falls permanently and preserves the sign of its roll', () => {
  const a = initialExpertBridge(),
    b = initialExpertBridge();
  expect(stepExpertBridge(a, 1)).toBe(false);
  expect(a.height).toBe(0);
  triggerExpertBridge(a, 1);
  triggerExpertBridge(b, -1);
  for (let i = 0; i < 49; i++) {
    expect(stepExpertBridge(a, 1)).toBe(false);
    stepExpertBridge(b, -1);
  }
  expect(a.height).toBe(-6);
  expect(stepExpertBridge(a, 1)).toBe(true);
  stepExpertBridge(b, -1);
  expect(a.height).toBeCloseTo(-7.08);
  expect(a.degrees).toBe(-b.degrees);
  let sounds = 0;
  for (let i = 0; i < 600; i++) if (stepExpertBridge(a, 1)) sounds++;
  expect(sounds).toBe(0);
  expect(a.alive).toBe(false);
  expect(stepExpertBridge(a, 1)).toBe(false);
});
it('a saw accelerates after activation and cuts exactly once at its own break marker', () => {
  const saw = initialExpertSaw(90);
  expect(stepExpertSaw(saw, 1)).toBe(false);
  expect(saw.travel).toBe(0);
  saw.alerted = true;
  for (let i = 0; i < 300; i++) stepExpertSaw(saw, 1);
  expect(saw.bladeSpeed).toBe(25);
  expect(saw.depth).toBe(0);
  saw.active = true;
  const crossings = [];
  for (let i = 0; i < 200; i++) if (stepExpertSaw(saw, 100)) crossings.push(i);
  expect(crossings).toHaveLength(1);
  expect(saw.alive).toBe(false);
  expect(stepExpertSaw(saw, 100)).toBe(false);
});
it('recognizes only native Expert events and score zones', () => {
  expect(
    [
      'CALLHAMMER',
      'HAMMERCHASE',
      'ALERTJUDGES',
      'BELL',
      'ALERTSAW1',
      'ALERTSAW2',
      'ACTIVATESAW1',
      'ACTIVATESAW2',
    ].map((n) => parseExpertTrigger(`E:${n}`)),
  ).toEqual([
    'callHammer',
    'chaseHammer',
    'judges',
    'bell',
    'alertSaw1',
    'alertSaw2',
    'activateSaw1',
    'activateSaw2',
  ]);
  expect(parseExpertTrigger(' E:score9 ')).toEqual({ score: 9 });
  for (const invalid of [
    'N:SCORE5',
    'E:SCORE',
    'E:SCORE5<bad>',
    'E:ACTIVATESAW3',
    '',
  ])
    expect(parseExpertTrigger(invalid)).toBeUndefined();
});
it('the hammer rises, swings with native1.15 growth, holds25 updates and returns before choosing another target', () => {
  const hammer = initialExpertHammer({ x: 10, y: 20, z: 30 });
  expect(stepExpertHammer(hammer)).toBe(false);
  expect(hammer.depth).toBe(1000);
  hammer.called = true;
  stepExpertHammer(hammer);
  expect(hammer.depth).toBe(900);
  startExpertHammer(hammer);
  startExpertHammer(hammer);
  let tick = 0,
    hits = 0;
  while (hammer.phase === 1 && tick++ < 100)
    if (stepExpertHammer(hammer)) hits++;
  expect(hits).toBe(1);
  expect(tick).toBe(38);
  expect(hammer.angle).toBe(90);
  expect(hammer.wait).toBe(25);
  for (let i = 0; i < 24; i++) stepExpertHammer(hammer);
  expect(hammer.phase).toBe(2);
  stepExpertHammer(hammer);
  expect(hammer.phase).toBe(0);
  for (let i = 0; i < 9; i++) stepExpertHammer(hammer);
  expect(hammer.angle).toBe(0);
});

it('matches arithmetic samples executed from the local x86 binary', async () => {
  const { default: evidence } =
    await import('../../../third_party/hamsterball-expert-evidence.json');
  for (const run of evidence.fan) {
    const state = initialExpertFan(false, 0);
    for (let tick = 1; tick <= 500; tick++) {
      stepExpertFan(state, run.slow);
      const sample = run.samples.find((s) => s.tick === tick);
      if (sample) {
        expect(state.speed).toBe(sample.speed);
        expect(state.depth).toBe(sample.pitch);
      }
    }
  }
  const bridge = initialExpertBridge();
  triggerExpertBridge(bridge, 1);
  for (let i = 0; i < 49; i++) stepExpertBridge(bridge, 1);
  for (let tick = 1; tick <= 100; tick++) {
    stepExpertBridge(bridge, 1);
    const sample = evidence.bridge.find((s) => s.fallTick === tick);
    if (sample) {
      expect(bridge.height).toBe(sample.height);
      expect(bridge.fallSpeed).toBe(sample.speed);
      expect(bridge.degrees).toBe(sample.degrees);
    }
  }
});

it('matches the executed Arena fan scheduler, holds the opening and resets1000..1499', async () => {
  const { initialExpertArenaFans, stepExpertArenaFans } =
    await import('./hamsterballExpertMechanics');
  const { default: evidence } =
    await import('../../../third_party/hamsterball-expert-arena-evidence.json');
  const values = [0.25, 373.1 / 512, 0, 355.1 / 512, 0.75, 338.1 / 512];
  let cursor = 0;
  const random = () => values[cursor++]!;
  const state = initialExpertArenaFans();
  const stopped = [false, false, false, false];
  for (let n = 0; n < 100; n++)
    expect(stepExpertArenaFans(state, 4, random, false)).toEqual({
      activate: undefined,
      stopAll: false,
    });
  expect(state.remaining).toBe(1000);
  expect(cursor).toBe(0);
  for (let tick = 1; tick <= 3728; tick++) {
    const command = stepExpertArenaFans(state, 4, random, true);
    if (command.stopAll) stopped.fill(true);
    if (command.activate !== undefined) stopped[command.activate] = false;
    const sample = evidence.samples.find((s) => s.tick === tick);
    if (sample) {
      expect(state.remaining).toBe(sample.remaining);
      expect(command.activate === undefined ? [] : [command.activate]).toEqual(
        sample.activated,
      );
      expect(stopped).toEqual(sample.stopped);
    }
  }
  for (const value of [0, 499.9 / 512, 500.1 / 512, 511.9 / 512]) {
    const s = initialExpertArenaFans();
    s.remaining = 1;
    stepExpertArenaFans(s, 0, () => value, true);
    expect(s.remaining).toBeGreaterThanOrEqual(1000);
    expect(s.remaining).toBeLessThanOrEqual(1499);
  }
});

it('fans exclude triangle edges and forward corners, matching the native containment oracle', () => {
  for (const sample of arenaEvidence.fanTriangle.samples) {
    expect(expertFanContains(sample.x, sample.z, sample.front === 100)).toBe(
      sample.inside,
    );
  }
});
