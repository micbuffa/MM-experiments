import type { MeshWorldBatch, ParsedMeshWorld } from './parseMeshWorld';
export function deathSurfaceFixture(
  kind: MeshWorldBatch['kind'] = 'limit',
  name = 'E:LIMIT',
): Pick<ParsedMeshWorld, 'positions' | 'batches'> {
  const color = { r: 1, g: 1, b: 1, a: 1 };
  return {
    positions: new Float32Array([-2, 0, -2, 2, 0, -2, 2, 0, 2, -2, 0, 2]),
    batches: [
      {
        name,
        kind,
        noShadow: true,
        noCollide: true,
        indices: [0, 1, 2, 0, 2, 3],
        material: {
          diffuse: color,
          ambient: color,
          specular: color,
          emissive: color,
          power: 0,
          flags: 0,
          textures: [],
        },
      },
    ],
  };
}

export function emptyWorldFixture(): ParsedMeshWorld {
  const zero = { x: 0, y: 0, z: 0 };
  return {
    ...deathSurfaceFixture('solid', ''),
    normals: new Float32Array(12),
    uvs: new Float32Array(8),
    markers: [],
    splines: [],
    lights: [],
    spawn1P: zero,
    spawn2P: [zero, zero],
    safeSpots: [],
    flags: [],
    badBalls: [],
    mousetraps: [],
    goalBounds: null,
    limitMinY: -100,
    noDizzyBounds: [],
    popoutBounds: [],
    courseBounds: {
      minX: -10,
      maxX: 10,
      minY: -100,
      maxY: 10,
      minZ: -10,
      maxZ: 10,
    },
  };
}
