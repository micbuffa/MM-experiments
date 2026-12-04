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
