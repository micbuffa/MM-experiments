import type { Vec3 } from '../levels/remasterLevel';
import type { RemasterEvent } from '../engine/remasterSimulation';
import type { HamsterballNativeProp } from './hamsterballLevel3';
import { hamsterballSoundGain } from './hamsterballLevel3';
import { touchesMousetrap } from './hamsterballMechanics';
import type { ParsedMeshWorld } from './parseMeshWorld';
import {
  initialExpertArenaFans,
  stepExpertArenaFans,
  initialExpertFan,
  stepExpertFan,
  expertFanForce,
  expertFanContains,
  initialExpertBridge,
  triggerExpertBridge,
  stepExpertBridge,
  initialExpertSaw,
  stepExpertSaw,
  initialExpertHammer,
  startExpertHammer,
  stepExpertHammer,
  parseExpertTrigger,
  type ExpertPose,
} from './hamsterballExpertMechanics';

interface ExpertPlayer {
  readonly id: 1 | 2;
  position: Vec3;
  velocity: Vec3;
  readonly life: string;
  readonly collisionRadius: number;
}
interface ExpertPhysics {
  setMarblePosition?(index: 0 | 1, position: Vec3): void;
  setHamsterballPropPose?(index: number, pose: ExpertPose): void;
  setHamsterballPropSolid?(index: number, solid: boolean): void;
}
const SCALE = 0.025,
  TICK = 0.011,
  RAD = Math.PI / 180;
const source = (p: Vec3): Vec3 => ({
  x: p.x / SCALE,
  y: p.y / SCALE,
  z: p.z / SCALE,
});
/** Simulation owns all states; scene and Havok receive the same poses. No render-time animation. */
export function createExpertMechanisms(
  world: ParsedMeshWorld,
  props: readonly HamsterballNativeProp[],
  random: () => number,
  frenzied: boolean,
  arena = false,
) {
  const tagged = props.map((prop, index) => ({ prop, index }));
  const fans = tagged
    .filter((p) => p.prop.motion === 'expertFanBody')
    .map((p) => ({
      ...p,
      blades:
        tagged.find(
          (b) =>
            b.prop.motion === 'expertFanBlades' &&
            b.prop.origin === p.prop.origin,
        )?.index ??
        tagged.find(
          (b) =>
            b.prop.motion === 'expertFanBlades' &&
            b.prop.origin.x === p.prop.origin.x &&
            b.prop.origin.z === p.prop.origin.z,
        )?.index,
      state: initialExpertFan(true, 0),
      slow: p.prop.markerName?.includes('SLOW') === true,
      superFan: p.prop.markerName?.includes('SUPER') === true,
    }));
  const bridges = tagged
    .filter((p) => p.prop.motion === 'expertBridge')
    .map((p) => ({
      ...p,
      group: p.prop.markerName?.includes('1') ? 1 : 2,
      sign: p.prop.markerName?.includes('NEG') ? -1 : 1,
      state: initialExpertBridge(),
    }));
  const saws = tagged
    .filter((p) => p.prop.motion === 'expertSaw')
    .map((p) => {
      const group = p.prop.markerName?.endsWith('1') ? 1 : 2;
      const stop = world.markers.find(
        (m) => m.name === `SAW${group}-BREAK`,
      )?.position;
      return {
        ...p,
        group,
        face: tagged.find(
          (f) =>
            f.prop.motion === 'expertSawFace' &&
            f.prop.origin.x === p.prop.origin.x &&
            f.prop.origin.z === p.prop.origin.z,
        )?.index,
        state: initialExpertSaw(0),
        breakDistance: stop
          ? (group === 1
              ? p.prop.origin.z - stop.z
              : stop.x - p.prop.origin.x) / SCALE
          : Infinity,
      };
    });
  const hammerProp = tagged.find((p) => p.prop.motion === 'expertHammer');
  let hammer = initialExpertHammer(
    source(hammerProp?.prop.origin ?? { x: 0, y: 0, z: 0 }),
  );
  const areas = [1, 2, 4, 3].flatMap((n) => {
    const marker = world.markers.find((m) => m.name === `HAMMERAREA${n}`);
    return marker ? [source(marker.position)] : [];
  });
  const safeSmack = source(
    world.markers.find((m) => m.name === 'HAMMERSAFESMACK')?.position ?? {
      x: 0,
      y: 0,
      z: 0,
    },
  );
  const judges = tagged
    .filter((p) => p.prop.motion === 'expertJudge')
    .map((p) => ({
      ...p,
      hidden: true,
      depth: 400,
      delay: 100,
      phase: 0,
      heading: 290,
      score: 0,
    }));
  const bells = tagged.filter((p) => p.prop.motion === 'expertBell');
  let arenaFans = initialExpertArenaFans();
  let bellAmplitude = 0,
    bellPhase = 0;
  let fanVolume = 0,
    sawVolume = 0;
  const contacts = [new Set<number>(), new Set<number>()];
  const deadly = [false, false];
  const triggers = world.batches.flatMap((batch, index) => {
    const trigger = parseExpertTrigger(batch.name);
    return trigger
      ? [
          {
            trigger,
            index,
            mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
          },
        ]
      : [];
  });
  const poses: (ExpertPose | undefined)[] = props.map(() => undefined);
  const origin = { x: 0, y: 0, z: 0 };
  function sound(
    events: RemasterEvent[],
    name: Extract<RemasterEvent, { type: 'hamsterballSfx' }>['sound'],
    position: Vec3,
    players: readonly ExpertPlayer[],
  ) {
    events.push({
      type: 'hamsterballSfx',
      player: 1,
      sound: name,
      gain: hamsterballSoundGain(
        position,
        players.map((p) => p.position),
      ),
    });
  }
  function inArea(p: Vec3) {
    if (areas.length !== 4) return false;
    let positive = false,
      negative = false;
    for (let i = 0; i < 4; i++) {
      const a = areas[i]!,
        b = areas[(i + 1) % 4]!;
      const cross = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
      positive ||= cross > 0;
      negative ||= cross < 0;
    }
    return !(positive && negative);
  }
  function pose(
    index: number,
    position: Vec3,
    yaw = props[index]?.yaw ?? 0,
    pitch = 0,
    roll = 0,
    visible = true,
  ) {
    poses[index] = { position, yaw, pitch, roll, visible };
  }
  function reset() {
    for (const f of fans)
      f.state = initialExpertFan(true, Math.floor(random() * 512) % 360);
    for (const f of fans)
      if (f.prop.markerName?.includes('UP'))
        f.state.speed = Math.floor(random() * 32) % 25;
    arenaFans = initialExpertArenaFans();
    if (arena) for (const f of fans) f.state.stopped = false;
    for (const b of bridges) b.state = initialExpertBridge();
    for (const s of saws)
      s.state = initialExpertSaw(Math.floor(random() * 512) % 360);
    for (const j of judges) {
      j.hidden = true;
      j.depth = 400;
      j.delay = 100 + (Math.floor(random() * 64) % 50);
      j.phase = Math.floor(random() * 512) % 360;
      j.heading =
        290 + (Math.floor(random() * 16) % 10) * (random() < 0.5 ? -1 : 1);
      j.score = 0;
    }
    hammer = initialExpertHammer(source(hammerProp?.prop.origin ?? origin));
    bellAmplitude = bellPhase = 0;
    fanVolume = sawVolume = 0;
    deadly.fill(false);
    poses.fill(undefined);
    for (const { prop, index } of tagged)
      if (prop.motion.startsWith('expert')) pose(index, { ...prop.origin });
    if (hammerProp)
      pose(
        hammerProp.index,
        {
          ...hammerProp.prop.origin,
          y: hammerProp.prop.origin.y - 1000 * SCALE,
        },
        0,
        90 * RAD,
      );
    for (const j of judges)
      pose(
        j.index,
        { ...j.prop.origin, y: j.prop.origin.y - 420 * SCALE },
        j.heading * RAD,
      );
    for (const f of fans)
      pose(f.index, { ...f.prop.origin, y: f.prop.origin.y - 500 * SCALE });
    for (const f of fans)
      if (f.blades !== undefined)
        pose(
          f.blades,
          { ...f.prop.origin, y: f.prop.origin.y - 500 * SCALE },
          f.prop.yaw,
          f.state.angle * RAD,
        );
    for (const s of saws)
      pose(
        s.index,
        { ...s.prop.origin, y: s.prop.origin.y - 500 * SCALE },
        s.group === 2 ? -Math.PI / 2 : 0,
        s.state.angle * RAD,
      );
    for (const s of saws)
      if (s.face !== undefined)
        pose(
          s.face,
          { ...s.prop.origin, y: s.prop.origin.y - 530 * SCALE },
          s.group === 2 ? -Math.PI / 2 : 0,
        );
    for (const set of contacts) set.clear();
  }
  return {
    reset,
    contact(player: ExpertPlayer, center: Vec3, events: RemasterEvent[]) {
      let bellBonus = false;
      const set = contacts[player.id - 1]!;
      for (const item of triggers) {
        const touching = touchesMousetrap(
          center,
          player.collisionRadius + 0.03,
          origin,
          0,
          item.mesh,
        );
        if (!touching) {
          set.delete(item.index);
          continue;
        }
        if (set.has(item.index)) continue;
        set.add(item.index);
        const t = item.trigger;
        if (t === 'callHammer' && hammerProp && !hammer.called) {
          hammer.called = true;
          sound(events, 'Thwomp', hammerProp.prop.origin, [player]);
        }
        if (t === 'chaseHammer' && hammerProp) startExpertHammer(hammer);
        for (const s of saws) {
          if (t === `alertSaw${s.group}` && !s.state.alerted) {
            s.state.alerted = true;
            sound(events, 'SawStartup', s.prop.origin, [player]);
          }
          if (t === `activateSaw${s.group}` && !s.state.active) {
            s.state.active = true;
            sound(events, 'sawspeedy', s.prop.origin, [player]);
          }
        }
        if (t === 'judges') for (const j of judges) j.hidden = false;
        if (typeof t === 'object')
          for (const j of judges) {
            const integer =
              t.score + Math.floor(random() * 2) * (random() < 0.5 ? -1 : 1);
            const variation = Math.floor(random() * 8) % 5;
            j.score = Math.min(
              10,
              Math.max(
                0,
                integer +
                  (variation === 0
                    ? 0.5
                    : variation === 1
                      ? -0.5
                      : variation === 2
                        ? 1
                        : 0),
              ),
            );
          }
        if (t === 'bell') {
          bellBonus = true;
          bellAmplitude = 1;
          bellPhase = 90;
          sound(events, 'Bell', player.position, [player]);
        }
      }
      return bellBonus;
    },
    tick(
      players: readonly ExpertPlayer[],
      physics: ExpertPhysics,
      events: RemasterEvent[],
      running = true,
    ) {
      if (arena) {
        const command = stepExpertArenaFans(
          arenaFans,
          fans.length,
          random,
          running,
        );
        if (command.stopAll) for (const f of fans) f.state.stopped = true;
        const selected =
          command.activate === undefined ? undefined : fans[command.activate];
        if (selected) {
          selected.state.sleeping = false;
          selected.state.stopped = false;
          sound(events, 'fan-start', selected.prop.origin, players);
        }
      }
      fanVolume = sawVolume = 0;
      for (const f of fans) {
        if (
          !arena &&
          f.state.sleeping &&
          players.some(
            (p) =>
              (p.life === 'active' || p.life === 'falling') &&
              Math.hypot(
                p.position.x - f.prop.origin.x,
                p.position.y - f.prop.origin.y,
                p.position.z - f.prop.origin.z,
              ) <=
                550 * SCALE,
          )
        ) {
          f.state.sleeping = false;
          f.state.stopped = false;
          sound(events, 'fan-start', f.prop.origin, players);
        }
        stepExpertFan(f.state, f.slow);
        const fanPosition = {
          ...f.prop.origin,
          y: f.prop.origin.y - f.state.depth * SCALE,
        };
        pose(f.index, fanPosition);
        if (f.blades !== undefined)
          pose(f.blades, fanPosition, f.prop.yaw, f.state.angle * RAD);
        if (f.state.sleeping) continue;
        fanVolume = Math.max(
          fanVolume,
          hamsterballSoundGain(
            f.prop.origin,
            players.map((p) => p.position),
          ) * Math.min(1, f.state.speed / 31),
        );
        const c = Math.cos(f.prop.yaw ?? 0),
          s = Math.sin(f.prop.yaw ?? 0);
        for (const p of players) {
          if (p.life !== 'active' && p.life !== 'falling') continue;
          const dx = (p.position.x - f.prop.origin.x) / SCALE,
            dz = (p.position.z - f.prop.origin.z) / SCALE;
          const x = dx * c - dz * s,
            z = dx * s + dz * c,
            y = (p.position.y - f.prop.origin.y) / SCALE;
          if (!expertFanContains(x, z, frenzied) || Math.abs(y) > 350) continue;
          const force =
            expertFanForce(
              Math.hypot(y, z),
              f.slow,
              f.superFan,
              f.state.speed,
              frenzied,
            ) * SCALE;
          if (force === 0) continue;
          p.position = {
            x: p.position.x - c * force,
            y: p.position.y,
            z: p.position.z + s * force,
          };
          physics.setMarblePosition?.((p.id - 1) as 0 | 1, p.position);
        }
      }
      for (const s of saws) {
        if (stepExpertSaw(s.state, s.breakDistance)) {
          const choices = bridges.filter((b) => b.group === s.group);
          const bridge = choices[Math.floor(random() * choices.length)];
          if (bridge) triggerExpertBridge(bridge.state, bridge.sign);
          sound(events, 'SawCut', s.prop.origin, players);
        }
        if (s.state.alerted && s.state.alive)
          sawVolume = Math.max(
            sawVolume,
            hamsterballSoundGain(
              s.prop.origin,
              players.map((p) => p.position),
            ) * Math.min(1, s.state.bladeSpeed / 25),
          );
        const position = {
          ...s.prop.origin,
          y: s.prop.origin.y - s.state.depth * SCALE,
        };
        if (s.group === 1) position.z -= s.state.travel * SCALE;
        else position.x += s.state.travel * SCALE;
        pose(
          s.index,
          position,
          s.group === 2 ? -Math.PI / 2 : 0,
          s.state.angle * RAD,
          0,
          s.state.alive,
        );
        if (s.face !== undefined)
          pose(
            s.face,
            {
              ...position,
              y:
                position.y -
                (30 + Math.sin(s.state.angle * 2 * RAD) * 2.5) * SCALE,
            },
            s.group === 2 ? -Math.PI / 2 : 0,
            0,
            0,
            s.state.alive,
          );
        for (const p of players) {
          if (!s.state.alive) continue;
          const distance = Math.hypot(
            position.x - p.position.x,
            position.y - p.position.y,
            position.z - p.position.z,
          );
          const planeDistance =
            s.group === 1
              ? Math.abs(position.x - p.position.x)
              : Math.abs(position.z - p.position.z);
          if (
            distance < p.collisionRadius + 2.5 &&
            planeDistance < p.collisionRadius
          )
            deadly[p.id - 1] = true;
        }
      }
      for (const b of bridges) {
        if (stepExpertBridge(b.state, b.sign))
          sound(events, 'BreakBridge', b.prop.origin, players);
        pose(
          b.index,
          { ...b.prop.origin, y: b.prop.origin.y + b.state.height * SCALE },
          b.prop.yaw,
          0,
          b.state.degrees * RAD,
          b.state.alive,
        );
        physics.setHamsterballPropSolid?.(b.index, b.state.alive);
      }
      if (hammerProp) {
        if (stepExpertHammer(hammer)) {
          sound(
            events,
            'Thwomp',
            {
              x: hammer.look.x * SCALE,
              y: hammer.look.y * SCALE,
              z: hammer.look.z * SCALE,
            },
            players,
          );
          for (const p of players)
            if (
              Math.hypot(
                p.position.x / SCALE - hammer.look.x,
                p.position.y / SCALE - hammer.look.y,
                p.position.z / SCALE - hammer.look.z,
              ) <= 80
            )
              deadly[p.id - 1] = true;
        }
        if (hammer.chasing && hammer.phase === 0 && hammer.angle <= 1) {
          const candidates = players.filter(
            (p) =>
              (p.life === 'active' || p.life === 'falling') &&
              inArea(source(p.position)),
          );
          candidates.sort(
            (a, b) =>
              Math.hypot(
                a.position.x / SCALE - hammer.position.x,
                a.position.z / SCALE - hammer.position.z,
              ) -
              Math.hypot(
                b.position.x / SCALE - hammer.position.x,
                b.position.z / SCALE - hammer.position.z,
              ),
          );
          const target = candidates[0];
          if (target) {
            let lead = 35;
            let prediction: Vec3;
            do {
              prediction = {
                x:
                  target.position.x / SCALE +
                  ((target.velocity.x * TICK) / SCALE) * lead,
                y:
                  hammer.position.y +
                  ((target.velocity.y * TICK) / SCALE) * lead,
                z:
                  target.position.z / SCALE +
                  ((target.velocity.z * TICK) / SCALE) * lead,
              };
              if (inArea(prediction)) break;
              lead /= 2;
            } while (lead > 10);
            hammer.target = inArea(prediction) ? prediction : { ...safeSmack };
            const dx = hammer.target.x - hammer.position.x,
              dz = hammer.target.z - hammer.position.z;
            const distance = Math.hypot(dx, dz);
            const factor = distance === 0 ? 0 : (distance - 200) / distance;
            hammer.destination = {
              x: hammer.position.x + dx * factor,
              y: hammer.position.y,
              z: hammer.position.z + dz * factor,
            };
            hammer.phase = 1;
            hammer.angle = 0.5;
          }
        }
        pose(
          hammerProp.index,
          {
            x: hammer.position.x * SCALE,
            y: (hammer.position.y - hammer.depth) * SCALE,
            z: hammer.position.z * SCALE,
          },
          Math.atan2(
            hammer.look.x - hammer.position.x,
            hammer.look.z - hammer.position.z,
          ),
          (90 - hammer.angle) * RAD,
        );
      }
      for (const j of judges) {
        if (!j.hidden && --j.delay <= 0)
          j.depth = Math.max(
            0,
            Math.trunc(Math.fround(j.depth * Math.fround(0.8))),
          );
        j.phase += 2;
        pose(
          j.index,
          {
            ...j.prop.origin,
            y:
              j.prop.origin.y -
              (20 + j.depth) * SCALE +
              Math.sin(j.phase * RAD) * 1.5 * SCALE,
          },
          j.heading * RAD,
        );
      }
      bellPhase += 3;
      bellAmplitude = Math.max(0, bellAmplitude - 0.01);
      for (const b of bells)
        pose(
          b.index,
          b.prop.origin,
          0,
          Math.sin(bellPhase * RAD) * bellAmplitude * 45 * RAD,
          0,
        );
      for (const [index, p] of poses.entries())
        if (p) physics.setHamsterballPropPose?.(index, p);
    },
    deadly(player: 1 | 2) {
      const hit = deadly[player - 1] === true;
      deadly[player - 1] = false;
      return hit;
    },
    snapshot() {
      return {
        ambient: { fan: fanVolume, saw: sawVolume },
        ...(arena ? { arenaFanRemaining: arenaFans.remaining } : {}),
        poses: poses.map((p) =>
          p ? { ...p, position: { ...p.position } } : undefined,
        ),
        judges: judges.map((j) => ({
          index: j.index,
          score: j.score,
          visible: !j.hidden && j.depth === 0,
        })),
      };
    },
  };
}
