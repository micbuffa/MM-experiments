import {
  BinaryReader,
  HAMSTERBALL_WORLD_SCALE,
  type MeshWorldBatch,
  type MeshWorldGeometry,
} from './parseMeshWorld';

/** Local .MESH: named objects, translation, D3D material, strips (N+2 vertices), AABB. */
export function parseNativeMesh(
  bytes: Uint8Array,
  scale = HAMSTERBALL_WORLD_SCALE,
): MeshWorldGeometry {
  const reader = new BinaryReader(bytes),
    positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    batches: MeshWorldBatch[] = [];
  const objects = reader.u32();
  if (objects > 4096) throw new Error('Invalid native mesh object count');
  for (let object = 0; object < objects; object++) {
    const name = reader.str(),
      translation = [reader.f32(), reader.f32(), reader.f32()],
      material = reader.material(),
      strips = reader.u32(),
      indices: number[] = [];
    if (strips > reader.remaining / 4)
      throw new Error('Invalid native mesh strip count');
    for (let strip = 0; strip < strips; strip++) {
      const triangles = reader.u32(),
        vertices = triangles + 2,
        base = positions.length / 3;
      if (vertices > reader.remaining / 32)
        throw new Error('Truncated native mesh vertices');
      for (let vertex = 0; vertex < vertices; vertex++) {
        for (let axis = 0; axis < 3; axis++) {
          const coordinate = (reader.f32() + translation[axis]!) * scale;
          if (!Number.isFinite(coordinate))
            throw new Error('Non-finite native mesh position');
          positions.push(coordinate);
        }
        normals.push(reader.f32(), reader.f32(), reader.f32());
        uvs.push(reader.f32(), 1 - reader.f32());
      }
      for (let triangle = 0; triangle < triangles; triangle++)
        indices.push(
          base + triangle,
          base + triangle + (triangle % 2 === 0 ? 2 : 1),
          base + triangle + (triangle % 2 === 0 ? 1 : 2),
        );
    }
    batches.push({
      name,
      kind: 'decal',
      noShadow: true,
      noCollide: true,
      material,
      indices,
    });
  }
  // Bounds are stored after all objects. Do not silently accept a different format.
  for (let i = 0; i < 6; i++) reader.f32();
  if (reader.remaining !== 0)
    throw new Error('Unexpected trailing native mesh data');
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    batches,
  };
}
