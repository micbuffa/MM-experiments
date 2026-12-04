import type { RemasterEvent } from '../engine/remasterSimulation';
import type { Vec3 } from '../levels/remasterLevel';
import {
  hamsterballSoundGain,
  type HamsterballNativeProp,
} from './hamsterballLevel3';
import type { HamsterballEnemyPhysics } from './hamsterballMechanics';
import { touchesMousetrap } from './hamsterballMechanics';
import type { ParsedMeshWorld } from './parseMeshWorld';
import {
  neonArenaBump,
  initialNeonFloor,
  stepNeonFloor,
  neonFloorVisible,
  makeNeonFloorDormant,
  initialNeonPlatform,
  activateNeonPlatform,
  stepNeonPlatform,
  initialNeonLighting,
  stepNeonLighting,
  contactNeonLighting,
} from './hamsterballNeonMechanics';

interface NeonPlayer {
  readonly id: 1 | 2;
  position: Vec3;
  readonly collisionRadius: number;
  readonly life: string;
  velocity?: Vec3;
}
/** Simulation-owned native states. No DOM, Babylon objects, timers or rendering loop. */
export function createNeonMechanisms(
  world: ParsedMeshWorld,
  props: readonly HamsterballNativeProp[],
  random: () => number,
  arena = false,
) {
  const platforms = props.flatMap((prop, index) =>
    prop.motion === 'neonPlatform'
      ? [{ prop, index, state: initialNeonPlatform() }]
      : [],
  );
  const floors = props.flatMap((prop, index) =>
    prop.motion === 'neonFloor'
      ? [
          {
            prop,
            index,
            dormant: prop.neonDormant === true,
            state: initialNeonFloor(0, prop.neonDormant),
          },
        ]
      : [],
  );
  let lighting = initialNeonLighting();
  const visible = props.map(() => true);
  const triggers = world.batches.flatMap((batch) => {
    const name = batch.name.trim().toUpperCase();
    const kind = name.startsWith('E:LIGHTSOFF')
      ? 'off'
      : name.startsWith('E:LIGHTSON')
        ? 'on'
        : name.startsWith('E:ZOOP')
          ? 'zoop'
          : undefined;
    return kind
      ? [
          {
            kind,
            mesh: { ...world, batches: [{ ...batch, noCollide: false }] },
          } as const,
        ]
      : [];
  });
  const origin = { x: 0, y: 0, z: 0 };
  const contactOrigin = { x: 0, y: 0, z: 0 };
  function reset() {
    lighting = initialNeonLighting();
    visible.fill(true);
    for (const p of platforms) p.state = initialNeonPlatform();
    for (const f of floors) {
      f.state = initialNeonFloor(Math.floor(random() * 128) % 100, f.dormant);
      visible[f.index] = neonFloorVisible(f.state);
    }
  }
  const sound = (
    events: RemasterEvent[],
    player: 1 | 2,
    name: 'NeonRide' | 'NeonFlicker' | 'lightsoff' | 'Zoopdown',
    gain = 1,
  ) => events.push({ type: 'hamsterballSfx', player, sound: name, gain });
  return {
    reset,
    tick(
      players: readonly NeonPlayer[],
      physics: Pick<
        HamsterballEnemyPhysics,
        'setHamsterballPropHeight' | 'setHamsterballPropSolid'
      > & {
        setMarblePosition(index: 0 | 1, position: Vec3): void;
      },
      events: RemasterEvent[],
    ) {
      stepNeonLighting(lighting);
      for (const floor of floors) {
        if (!floor.dormant || lighting.offCount > 0) {
          if (stepNeonFloor(floor.state))
            sound(
              events,
              1,
              'NeonFlicker',
              hamsterballSoundGain(
                floor.prop.origin,
                players.map((p) => p.position),
              ),
            );
        }
        visible[floor.index] = neonFloorVisible(floor.state);
        physics.setHamsterballPropSolid?.(floor.index, !floor.state.removed);
      }
      for (const platform of platforms) {
        const delta = stepNeonPlatform(platform.state) * 0.025;
        if (delta !== 0)
          for (let i = 0; i < players.length; i++) {
            const p = players[i]!;
            if (p.life !== 'active' && p.life !== 'falling') continue;
            // Native0x44be40 tests strict source X/Z windows, without a Y guard.
            if (
              Math.abs(
                Math.fround(p.position.x / 0.025) -
                  Math.fround(platform.prop.origin.x / 0.025),
              ) < 22 &&
              Math.abs(
                Math.fround(p.position.z / 0.025) -
                  Math.fround(platform.prop.origin.z / 0.025),
              ) < 22
            ) {
              p.position = { ...p.position, y: p.position.y + delta };
              physics.setMarblePosition(i as 0 | 1, p.position);
            }
          }
        physics.setHamsterballPropHeight?.(
          platform.index,
          platform.state.heightSource * 0.025,
        );
      }
    },
    contact(
      player: NeonPlayer,
      center: Vec3,
      events: RemasterEvent[],
      physics?: { setMarbleVelocity?(index: 0 | 1, velocity: Vec3): void },
    ) {
      const index = (player.id - 1) as 0 | 1;
      if (arena && player.velocity) {
        for (const floor of floors) {
          if (
            floor.state.removed ||
            !touchesMousetrap(
              center,
              player.collisionRadius + 0.03,
              floor.prop.origin,
              floor.prop.yaw ?? 0,
              floor.prop.world,
            )
          )
            continue;
          const source = 0.011 / 0.025;
          const result = neonArenaBump({
            x: player.velocity.x * source,
            y: player.velocity.y * source,
            z: player.velocity.z * source,
          });
          player.velocity = {
            x: result.x / source,
            y: 0,
            z: result.z / source,
          };
          physics?.setMarbleVelocity?.(index, player.velocity);
          sound(events, player.id, 'Zoopdown');
        }
      }
      for (const platform of platforms) {
        contactOrigin.x = platform.prop.origin.x;
        contactOrigin.y =
          platform.prop.origin.y + platform.state.heightSource * 0.025;
        contactOrigin.z = platform.prop.origin.z;
        if (
          touchesMousetrap(
            center,
            player.collisionRadius + 0.03,
            contactOrigin,
            platform.prop.yaw ?? 0,
            platform.prop.world,
          ) &&
          activateNeonPlatform(platform.state)
        )
          sound(events, player.id, 'NeonRide');
      }
      for (const trigger of triggers) {
        if (
          !touchesMousetrap(
            center,
            player.collisionRadius + 0.03,
            origin,
            0,
            trigger.mesh,
          ) ||
          !contactNeonLighting(lighting, index, trigger.kind)
        )
          continue;
        sound(
          events,
          player.id,
          trigger.kind === 'zoop' ? 'Zoopdown' : 'lightsoff',
        );
        if (trigger.kind === 'on' && lighting.offCount === 0)
          for (const floor of floors)
            if (floor.dormant) {
              makeNeonFloorDormant(floor.state);
              visible[floor.index] = neonFloorVisible(floor.state);
            }
      }
    },
    heights(out: number[]) {
      for (const platform of platforms)
        out[platform.index] = platform.state.heightSource * 0.025;
    },
    snapshot() {
      return { visible: [...visible], lights: [...lighting.enabled] };
    },
  };
}
