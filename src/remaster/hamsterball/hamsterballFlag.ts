import type {
  MeshWorldBatch,
  MeshWorldVec3,
  ParsedMeshWorld,
} from './parseMeshWorld';
import { HAMSTERBALL_TICK_SECONDS } from './hamsterballMechanics';

// Native flag constructor 0x479980: width100, height75, amplitude20,10 strips.
export const HAMSTERBALL_FLAG_SEGMENTS = 10;
export const HAMSTERBALL_FLAG_WIDTH = 2.5;
export const HAMSTERBALL_FLAG_HEIGHT = 1.875;
/** Native 0x479bf0, phase +=5 degrees/update at0x40fbee. Local Z spans the cloth. */
export function writeHamsterballFlagPositions(
  out: Float32Array,
  seconds: number,
): void {
  const phase =
    Math.floor(Math.max(0, seconds) / HAMSTERBALL_TICK_SECONDS + 1e-7) * 5;
  for (let i = 0; i <= HAMSTERBALL_FLAG_SEGMENTS; i++) {
    const u = i / HAMSTERBALL_FLAG_SEGMENTS,
      angle = ((u * 360 - phase) * 1.5 * Math.PI) / 180,
      amplitude = u * 0.5,
      o = i * 6;
    out[o] = amplitude * Math.sin(angle);
    out[o + 1] = 0;
    out[o + 2] = u * HAMSTERBALL_FLAG_WIDTH;
    out[o + 3] = amplitude * Math.cos(angle);
    out[o + 4] = -HAMSTERBALL_FLAG_HEIGHT;
    out[o + 5] = u * HAMSTERBALL_FLAG_WIDTH;
    // Native 0x479d54/0x479e40 preserves the length of each edge strip.
    if (i > 0)
      for (let edge = 0; edge <= 3; edge += 3) {
        const a = o + edge,
          previous = a - 6;
        const dx = out[a]! - out[previous]!,
          dz = out[a + 2]! - out[previous + 2]!;
        const scale =
          HAMSTERBALL_FLAG_WIDTH /
          HAMSTERBALL_FLAG_SEGMENTS /
          Math.hypot(dx, dz);
        out[a] = out[previous]! + dx * scale;
        out[a + 2] = out[previous + 2]! + dz * scale;
      }
  }
}
export function hamsterballFlagIndices(): number[] {
  const indices: number[] = [];
  for (let i = 0; i < HAMSTERBALL_FLAG_SEGMENTS; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return indices;
}
/** Alpha-zero native helper geometry participates in physics, never in the image. */
export function isVisibleHamsterballBatch(
  batch: Pick<MeshWorldBatch, 'material'>,
): boolean {
  return batch.material.diffuse.a > 0;
}
/** Compact shadow geometry of the original mast, not an added visible pole. */
export function hamsterballFlagPole(
  world: ParsedMeshWorld,
  anchor: MeshWorldVec3,
) {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  for (const batch of world.batches) {
    if (batch.noCollide || !isVisibleHamsterballBatch(batch)) continue;
    for (let t = 0; t < batch.indices.length; t += 3) {
      const triangle = batch.indices.slice(t, t + 3);
      if (
        !triangle.every(
          (i) =>
            Math.abs(world.positions[i * 3]! - anchor.x) < 0.35 &&
            Math.abs(world.positions[i * 3 + 2]! - anchor.z) < 0.35 &&
            world.positions[i * 3 + 1]! <= anchor.y + 0.4 &&
            world.positions[i * 3 + 1]! >= anchor.y - 6,
        )
      )
        continue;
      for (const i of triangle) {
        indices.push(indices.length);
        positions.push(
          world.positions[i * 3]!,
          world.positions[i * 3 + 1]!,
          world.positions[i * 3 + 2]!,
        );
        normals.push(
          world.normals[i * 3]!,
          world.normals[i * 3 + 1]!,
          world.normals[i * 3 + 2]!,
        );
      }
    }
  }
  return { positions, normals, indices };
}
