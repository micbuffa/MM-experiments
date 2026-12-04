import type { MeshWorldBatch, MeshWorldColor4 } from './parseMeshWorld';

/** Native T: groups have a separate depth-biased overlay pass, including
 * untextured floor lights and tube rims. NOCOLLIDE alone is not this pass.
 */
export function isNeonOverlay(
  batch: Pick<MeshWorldBatch, 'name' | 'kind'>,
): boolean {
  return batch.kind === 'decal' && /^T:/i.test(batch.name.trim());
}

/** Video-reference adaptation, not an established native material override.
 * The local STARTSPOT/WARNING emissions are white, while the supplied Gold
 * footage shows yellow. Keep source textures, emission strength and alpha.
 * Call only for Neon; other materials keep their original emission.
 */
export function neonMaterialEmission(batch: MeshWorldBatch): MeshWorldColor4 {
  const emission = batch.material.emissive;
  if (
    batch.kind === 'decal' &&
    /^T:(?:STARTSPOT|WARNING)(?:$|[<(])/i.test(batch.name.trim())
  )
    return { ...emission, b: 0 };
  return emission;
}
