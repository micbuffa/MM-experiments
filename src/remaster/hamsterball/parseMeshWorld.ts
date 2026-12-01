export interface MeshWorldVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MeshWorldColor4 {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

export interface MeshWorldMaterial {
  readonly diffuse: MeshWorldColor4;
  readonly ambient: MeshWorldColor4;
  readonly specular: MeshWorldColor4;
  readonly emissive: MeshWorldColor4;
  readonly power: number;
  readonly flags: number;
  readonly textures: readonly string[];
}

export interface MeshWorldMarker {
  readonly name: string;
  readonly position: MeshWorldVec3;
  readonly rotation: MeshWorldVec3;
  readonly materials: readonly MeshWorldMaterial[];
}

export interface MeshWorldSpline {
  readonly name: string;
  readonly points: readonly MeshWorldVec3[];
}

export interface MeshWorldLight {
  readonly type: number;
  readonly position: MeshWorldVec3;
  readonly direction: MeshWorldVec3;
  readonly diffuse: readonly [number, number, number];
  readonly specular: readonly [number, number, number];
  readonly ambient: readonly [number, number, number];
}

export type MeshWorldBatchKind =
  'solid' | 'decal' | 'goal' | 'limit' | 'nodizzy' | 'trigger';

export interface MeshWorldBatch {
  readonly name: string;
  readonly kind: MeshWorldBatchKind;
  readonly noShadow: boolean;
  readonly noCollide: boolean;
  readonly material: MeshWorldMaterial;
  readonly indices: readonly number[];
}

export interface MeshWorldBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface MeshWorldBadBall {
  readonly home: MeshWorldVec3;
  readonly chaseRadius: number;
  readonly homeRadius: number;
}

export type MeshWorldGeometry = Pick<
  ParsedMeshWorld,
  'positions' | 'normals' | 'uvs' | 'batches'
>;

export interface ParsedMeshWorld {
  readonly chomperMesh?: MeshWorldGeometry;
  readonly bridgeChainMesh?: MeshWorldGeometry;
  readonly backgroundColor?: readonly [number, number, number];
  readonly arena?: boolean;
  readonly arenaSpawnMesh?: MeshWorldGeometry;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly batches: readonly MeshWorldBatch[];
  readonly markers: readonly MeshWorldMarker[];
  readonly splines: readonly MeshWorldSpline[];
  readonly lights: readonly MeshWorldLight[];
  readonly spawn1P: MeshWorldVec3;
  readonly spawn2P: readonly [MeshWorldVec3, MeshWorldVec3];
  readonly safeSpots: readonly MeshWorldVec3[];
  readonly flags: readonly MeshWorldMarker[];
  readonly badBalls: readonly MeshWorldBadBall[];
  readonly mousetraps: readonly MeshWorldVec3[];
  readonly mousetrapRotations?: readonly MeshWorldVec3[];
  readonly mousetrapMesh?: ParsedMeshWorld;
  readonly gluebieMesh?: ParsedMeshWorld;
  readonly popupSignMesh?: ParsedMeshWorld;
  readonly badBallMesh?: MeshWorldGeometry;
  readonly tarBubbleMesh?: MeshWorldGeometry;
  readonly tarCoatingMesh?: MeshWorldGeometry;
  readonly goalBounds: MeshWorldBounds | null;
  readonly limitMinY: number;
  readonly noDizzyBounds: readonly MeshWorldBounds[];
  readonly popoutBounds: readonly MeshWorldBounds[];
  readonly courseBounds: MeshWorldBounds;
}

/** Scales Hamsterball raw units (~140 units per start pad) to Remaster world units (~3.5 units). */
export const HAMSTERBALL_WORLD_SCALE = 0.025;

export interface GroupClassification {
  readonly kind: MeshWorldBatchKind;
  readonly noShadow: boolean;
  readonly noCollide: boolean;
}

export function classifyMeshWorldGroup(name: string): GroupClassification {
  const upper = name.toUpperCase();
  const noShadow = upper.includes('NOSHADOW');
  const noCollideTag = upper.includes('NOCOLLIDE');
  if (upper.startsWith('N:GOAL')) {
    return { kind: 'goal', noShadow: true, noCollide: false };
  }
  if (upper.startsWith('E:LIMIT')) {
    return { kind: 'limit', noShadow: true, noCollide: true };
  }
  if (upper.startsWith('E:NODIZZY')) {
    // E: groups are invisible event trigger volumes in Hamsterball, never solid walls.
    return { kind: 'nodizzy', noShadow: true, noCollide: true };
  }
  if (upper.startsWith('E:') || upper.startsWith('N:DROPIN')) {
    // E:DROPIN, E:POPOUT, E:PIPEBONK, N:DROPIN are invisible pipe/event triggers, never solid plugs.
    return { kind: 'trigger', noShadow: true, noCollide: true };
  }
  if (noCollideTag || upper.startsWith('T:')) {
    return { kind: 'decal', noShadow: true, noCollide: true };
  }
  return { kind: 'solid', noShadow, noCollide: false };
}

export class BinaryReader {
  private offset = 0;
  private readonly view: DataView;
  private readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get remaining(): number {
    return this.bytes.byteLength - this.offset;
  }

  get position(): number {
    return this.offset;
  }

  u32(): number {
    if (this.offset + 4 > this.bytes.byteLength) {
      throw new Error(`Unexpected EOF reading u32 at offset ${this.offset}`);
    }
    const v = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return v;
  }

  f32(): number {
    if (this.offset + 4 > this.bytes.byteLength) {
      throw new Error(`Unexpected EOF reading f32 at offset ${this.offset}`);
    }
    const v = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    return v;
  }

  str(): string {
    const len = this.u32();
    if (this.offset + len > this.bytes.byteLength) {
      throw new Error(
        `Unexpected EOF reading string (${len} bytes) at offset ${this.offset}`,
      );
    }
    let out = '';
    for (let i = 0; i < len; i++) {
      const ch = this.bytes[this.offset + i]!;
      if (ch !== 0) out += String.fromCharCode(ch);
    }
    this.offset += len;
    return out;
  }

  color4(): MeshWorldColor4 {
    return {
      r: this.f32(),
      g: this.f32(),
      b: this.f32(),
      a: this.f32(),
    };
  }

  material(): MeshWorldMaterial {
    const diffuse = this.color4();
    const ambient = this.color4();
    const specular = this.color4();
    const emissive = this.color4();
    const power = this.f32();
    const flags = this.u32();
    const texCount = this.u32();
    const textures: string[] = [];
    for (let i = 0; i < texCount; i++) {
      textures.push(this.str());
    }
    return { diffuse, ambient, specular, emissive, power, flags, textures };
  }
}

function expandBounds(
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  },
  x: number,
  y: number,
  z: number,
): void {
  if (x < bounds.minX) bounds.minX = x;
  if (x > bounds.maxX) bounds.maxX = x;
  if (y < bounds.minY) bounds.minY = y;
  if (y > bounds.maxY) bounds.maxY = y;
  if (z < bounds.minZ) bounds.minZ = z;
  if (z > bounds.maxZ) bounds.maxZ = z;
}

function emptyMutableBounds() {
  return {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY,
  };
}

function computeIndicesBounds(
  positions: Float32Array,
  indices: readonly number[],
): MeshWorldBounds | null {
  if (indices.length === 0) return null;
  const b = emptyMutableBounds();
  for (const idx of indices) {
    const o = idx * 3;
    expandBounds(b, positions[o]!, positions[o + 1]!, positions[o + 2]!);
  }
  return b;
}

/**
 * Parses a binary Hamsterball `.MESHWORLD` file (markers, camera splines, lights,
 * D3D vertex buffer, and recursive octree of triangle-strip batches) into
 * BabylonJS-ready geometry and gameplay metadata.
 */
export function parseMeshWorld(
  bytes: Uint8Array,
  scale = HAMSTERBALL_WORLD_SCALE,
): ParsedMeshWorld {
  const r = new BinaryReader(bytes);

  const markerCount = r.u32();
  const markers: MeshWorldMarker[] = [];
  for (let i = 0; i < markerCount; i++) {
    const name = r.str();
    const position: MeshWorldVec3 = {
      x: r.f32() * scale,
      y: r.f32() * scale,
      z: r.f32() * scale,
    };
    const rotation: MeshWorldVec3 = {
      x: r.f32(),
      y: r.f32(),
      z: r.f32(),
    };
    const matCount = r.u32();
    const materials: MeshWorldMaterial[] = [];
    for (let m = 0; m < matCount; m++) {
      materials.push(r.material());
    }
    markers.push({ name, position, rotation, materials });
  }

  const splineCount = r.u32();
  const splines: MeshWorldSpline[] = [];
  for (let i = 0; i < splineCount; i++) {
    const name = r.str();
    const ptCount = r.u32();
    const points: MeshWorldVec3[] = [];
    for (let p = 0; p < ptCount; p++) {
      points.push({
        x: r.f32() * scale,
        y: r.f32() * scale,
        z: r.f32() * scale,
      });
    }
    splines.push({ name, points });
  }

  const lightCount = r.u32();
  const lights: MeshWorldLight[] = [];
  for (let i = 0; i < lightCount; i++) {
    const type = r.u32();
    const position: MeshWorldVec3 = {
      x: r.f32() * scale,
      y: r.f32() * scale,
      z: r.f32() * scale,
    };
    const direction: MeshWorldVec3 = {
      x: r.f32(),
      y: r.f32(),
      z: r.f32(),
    };
    const diffuse: readonly [number, number, number] = [
      r.f32(),
      r.f32(),
      r.f32(),
    ];
    lights.push({
      type,
      position,
      direction,
      diffuse,
      specular: [1, 1, 1],
      ambient: [0.3, 0.3, 0.3],
    });
  }
  // Global scene colors (background RGB + ambient RGB, 6 floats = 24 bytes),
  // present even when lightCount === 0 (e.g. Level2-Bridge.MESHWORLD).
  const backgroundColor: readonly [number, number, number] = [
    r.f32(),
    r.f32(),
    r.f32(),
  ];
  for (let i = 0; i < 3; i++) r.f32();

  const vertexCount = r.u32();
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const courseB = emptyMutableBounds();
  for (let i = 0; i < vertexCount; i++) {
    const x = r.f32() * scale;
    const y = r.f32() * scale;
    const z = r.f32() * scale;
    const nx = r.f32();
    const ny = r.f32();
    const nz = r.f32();
    const u = r.f32();
    const v = r.f32();
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    normals[i * 3] = nx;
    normals[i * 3 + 1] = ny;
    normals[i * 3 + 2] = nz;
    // Direct3D V=0 is top; BabylonJS Texture defaults to invertY=true so flip V.
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = 1 - v;
    expandBounds(courseB, x, y, z);
  }

  const batches: MeshWorldBatch[] = [];
  const goalIndices: number[] = [];
  const limitIndices: number[] = [];
  const noDizzyBounds: MeshWorldBounds[] = [];
  const popoutBounds: MeshWorldBounds[] = [];

  function readNode(): void {
    // 6-float AABB (minX, minY, minZ, maxX, maxY, maxZ)
    for (let k = 0; k < 6; k++) r.f32();
    const childCount = r.u32();
    if (childCount > 0) {
      for (let i = 0; i < childCount; i++) readNode();
      return;
    }
    const groupCount = r.u32();
    for (let g = 0; g < groupCount; g++) {
      const name = r.str();
      const material = r.material();
      const cls = classifyMeshWorldGroup(name);
      const runCount = r.u32();
      const indices: number[] = [];
      for (let run = 0; run < runCount; run++) {
        const primCount = r.u32();
        const startVtx = r.u32();
        for (let t = 0; t < primCount; t++) {
          // BabylonJS left-handed front faces are CW when viewed from +normal
          // (swap i1/i2 vs right-handed cross product so floors face +Y and walls face outward).
          const i0 = startVtx + t;
          const i1 = startVtx + t + (t % 2 === 0 ? 2 : 1);
          const i2 = startVtx + t + (t % 2 === 0 ? 1 : 2);
          if (i0 < vertexCount && i1 < vertexCount && i2 < vertexCount) {
            indices.push(i0, i1, i2);
          }
        }
      }
      if (indices.length > 0) {
        batches.push({
          name,
          kind: cls.kind,
          noShadow: cls.noShadow,
          noCollide: cls.noCollide,
          material,
          indices,
        });
        if (cls.kind === 'goal') {
          for (const idx of indices) goalIndices.push(idx);
        } else if (cls.kind === 'limit') {
          for (const idx of indices) limitIndices.push(idx);
        } else if (cls.kind === 'nodizzy') {
          const bb = computeIndicesBounds(positions, indices);
          if (bb) noDizzyBounds.push(bb);
        } else if (
          cls.kind === 'trigger' &&
          name.toUpperCase().startsWith('E:POPOUT')
        ) {
          const bb = computeIndicesBounds(positions, indices);
          if (bb) popoutBounds.push(bb);
        }
      }
    }
  }
  readNode();

  const findMarker = (prefix: string): MeshWorldMarker | undefined =>
    markers.find((m) => m.name.toUpperCase() === prefix);
  const start1 = findMarker('START1-1')?.position ?? { x: 0, y: 1, z: 0 };
  const start2A = findMarker('START2-1')?.position ?? {
    x: start1.x - 0.8,
    y: start1.y,
    z: start1.z,
  };
  const start2B = findMarker('START2-2')?.position ?? {
    x: start1.x + 0.8,
    y: start1.y,
    z: start1.z,
  };
  const safeSpots = markers
    .filter((m) => /^SAFE(SPOT|POS)/i.test(m.name.trim()))
    .map((m) => m.position);
  const flags = markers.filter((m) => m.name.toUpperCase().startsWith('FLAG'));
  const badBalls: MeshWorldBadBall[] = [];
  for (const m of markers) {
    if (!m.name.toUpperCase().startsWith('BADBALL')) continue;
    const chaseMatch = /<CHASE>([0-9.]+)<\/CHASE>/i.exec(m.name);
    const homeMatch = /<HOME>([0-9.]+)<\/HOME>/i.exec(m.name);
    badBalls.push({
      home: m.position,
      chaseRadius: (chaseMatch ? Number(chaseMatch[1]) : 300) * scale,
      homeRadius: (homeMatch ? Number(homeMatch[1]) : 375) * scale,
    });
  }
  const mousetraps = markers
    .filter((m) => m.name.trim().toUpperCase().startsWith('MOUSETRAP'))
    .map((m) => m.position);
  const goalBounds = computeIndicesBounds(positions, goalIndices);
  const limitBounds = computeIndicesBounds(positions, limitIndices);
  const limitMinY = limitBounds ? limitBounds.minY : courseB.minY - 5;

  return {
    backgroundColor,
    positions,
    normals,
    uvs,
    batches,
    markers,
    splines,
    lights,
    spawn1P: start1,
    spawn2P: [start2A, start2B],
    safeSpots,
    flags,
    badBalls,
    mousetraps,
    mousetrapRotations: markers
      .filter((m) => m.name.trim().toUpperCase().startsWith('MOUSETRAP'))
      .map((m) => m.rotation),
    goalBounds,
    limitMinY,
    noDizzyBounds,
    popoutBounds,
    courseBounds:
      vertexCount > 0
        ? courseB
        : { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 },
  };
}

/**
 * Merges a sub-mesh `.MESHWORLD` (such as `Level2-Bridge.MESHWORLD`) into a
 * base course world at the given world-space marker offset.
 */
export function mergeSubMeshWorld(
  base: ParsedMeshWorld,
  sub: ParsedMeshWorld,
  offset: MeshWorldVec3,
): ParsedMeshWorld {
  const baseVertCount = base.positions.length / 3;
  const subVertCount = sub.positions.length / 3;
  const totalVerts = baseVertCount + subVertCount;

  const positions = new Float32Array(totalVerts * 3);
  positions.set(base.positions, 0);
  for (let i = 0; i < subVertCount; i++) {
    const o = i * 3;
    const dst = (baseVertCount + i) * 3;
    positions[dst] = sub.positions[o]! + offset.x;
    positions[dst + 1] = sub.positions[o + 1]! + offset.y;
    positions[dst + 2] = sub.positions[o + 2]! + offset.z;
  }

  const normals = new Float32Array(totalVerts * 3);
  normals.set(base.normals, 0);
  normals.set(sub.normals, base.normals.length);

  const uvs = new Float32Array(totalVerts * 2);
  uvs.set(base.uvs, 0);
  uvs.set(sub.uvs, base.uvs.length);

  const shiftedSubBatches: MeshWorldBatch[] = sub.batches.map((b) => ({
    ...b,
    indices: b.indices.map((idx) => idx + baseVertCount),
  }));

  return {
    ...base,
    positions,
    normals,
    uvs,
    batches: [...base.batches, ...shiftedSubBatches],
  };
}

/** Finds the nearest Hamsterball SAFESPOT at or slightly above the marble's current Y. */
export function findNearestSafeSpot(
  pos: MeshWorldVec3,
  safeSpots: readonly MeshWorldVec3[],
  fallback: MeshWorldVec3,
): MeshWorldVec3 {
  let best = fallback;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const spot of safeSpots) {
    const dy = Math.abs(spot.y - pos.y);
    const dXZ = Math.hypot(spot.x - pos.x, spot.z - pos.z);
    // Strongly prefer checkpoints on the same tier (within 2.5 world units vertically).
    const score = dXZ + dy * 4;
    if (score < bestScore) {
      bestScore = score;
      best = spot;
    }
  }
  return best;
}
