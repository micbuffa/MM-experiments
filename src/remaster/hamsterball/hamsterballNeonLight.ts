import type { MeshWorldVec3 } from './parseMeshWorld';
import { HAMSTERBALL_WORLD_SCALE as SCALE } from './parseMeshWorld';

/** Native0x429c3b..0x429cf1: each active player's light is offset(20,30,-20)source. */
export function writeNeonPlayerLightPosition(
  player: MeshWorldVec3,
  out: { x: number; y: number; z: number },
): void {
  out.x = Math.fround(Math.fround(player.x / SCALE) + 20) * SCALE;
  out.y = Math.fround(Math.fround(player.y / SCALE) + 30) * SCALE;
  out.z = Math.fround(Math.fround(player.z / SCALE) - 20) * SCALE;
}

/** Arena0x42a2b0: one shared yellow light at mean X/Z and fixed source Y30. */
export function writeNeonArenaLightPosition(
  players: readonly MeshWorldVec3[],
  out: { x: number; y: number; z: number },
): void {
  let x = 0,
    z = 0;
  for (const p of players) {
    x = Math.fround(x + Math.fround(p.x / SCALE));
    z = Math.fround(z + Math.fround(p.z / SCALE));
  }
  out.x = players.length ? Math.fround(x / players.length) * SCALE : 0;
  out.y = 30 * SCALE;
  out.z = players.length ? Math.fround(z / players.length) * SCALE : 0;
}
