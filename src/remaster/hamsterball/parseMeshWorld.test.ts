import { describe, expect, it } from 'vitest';
import {
  HAMSTERBALL_COURSES,
  getHamsterballCourse,
} from './hamsterballCatalog';
import {
  classifyMeshWorldGroup,
  findNearestSafeSpot,
  mergeSubMeshWorld,
  parseMeshWorld,
} from './parseMeshWorld';

function buildSyntheticMeshWorld(): Uint8Array {
  const chunks: Uint8Array[] = [];
  const pushU32 = (v: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, v, true);
    chunks.push(b);
  };
  const pushF32 = (v: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setFloat32(0, v, true);
    chunks.push(b);
  };
  const pushStr = (s: string) => {
    const raw = new Uint8Array(s.length + 1);
    for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
    pushU32(raw.length);
    chunks.push(raw);
  };
  const pushMat = (tex?: string) => {
    // 17 floats (diffuse, ambient, specular, emissive, power) + flags
    for (let i = 0; i < 17; i++) pushF32(i % 4 === 3 ? 1 : 0.8);
    pushU32(1);
    if (tex) {
      pushU32(1);
      pushStr(tex);
    } else {
      pushU32(0);
    }
  };

  // 4 markers: START1-1, START2-1, SAFESPOT, FLAG01
  pushU32(4);
  // START1-1
  pushStr('START1-1');
  pushF32(40);
  pushF32(80);
  pushF32(-40);
  pushF32(0);
  pushF32(0);
  pushF32(0);
  pushU32(0);
  // START2-1
  pushStr('START2-1');
  pushF32(0);
  pushF32(80);
  pushF32(-40);
  pushF32(0);
  pushF32(0);
  pushF32(0);
  pushU32(0);
  // SAFESPOT
  pushStr('SAFESPOT');
  pushF32(200);
  pushF32(40);
  pushF32(-200);
  pushF32(0);
  pushF32(0);
  pushF32(0);
  pushU32(0);
  // FLAG01 with material
  pushStr('FLAG01');
  pushF32(400);
  pushF32(0);
  pushF32(-400);
  pushF32(0);
  pushF32(-45);
  pushF32(0);
  pushU32(1);
  pushMat('BlackCheckerFlag.png');

  // 1 spline (CameraLocus with 2 points)
  pushU32(1);
  pushStr('CameraLocus');
  pushU32(2);
  pushF32(400);
  pushF32(200);
  pushF32(-400);
  pushF32(0);
  pushF32(200);
  pushF32(0);

  // 1 light (16 * 4 bytes)
  pushU32(1);
  pushU32(0);
  for (let i = 0; i < 15; i++) pushF32(1);

  // 4 vertices (2-triangle strip)
  pushU32(4);
  const verts = [
    [0, 0, 0, 0, 1, 0, 0, 0],
    [40, 0, 0, 0, 1, 0, 1, 0],
    [0, 0, 40, 0, 1, 0, 0, 1],
    [40, 0, 40, 0, 1, 0, 1, 1],
  ];
  for (const v of verts) {
    for (const f of v) pushF32(f);
  }

  // Root node with 1 child leaf containing 5 semantic groups
  for (let i = 0; i < 6; i++) pushF32(0);
  pushU32(1); // 1 child
  // Leaf node
  for (let i = 0; i < 6; i++) pushF32(0);
  pushU32(0); // 0 children -> leaf
  pushU32(5); // 5 groups

  const groups: Array<[string, string | undefined]> = [
    ['S:Walls(NOSHADOW)', 'PinkChecker.bmp'],
    ['T:StartSpot(NOCOLLIDE)', 'Decal-Start.png'],
    ['N:GOAL', undefined],
    ['E:LIMIT', undefined],
    ['E:NODIZZY<TIME>200</TIME>', undefined],
  ];
  for (const [gName, gTex] of groups) {
    pushStr(gName);
    pushMat(gTex);
    pushU32(1); // 1 run
    pushU32(2); // 2 tris in strip (4 verts)
    pushU32(0); // startVtx = 0
  }

  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

describe('parseMeshWorld & hamsterballCatalog', () => {
  it('classifies all Hamsterball octree semantic tags accurately', () => {
    expect(classifyMeshWorldGroup('')).toEqual({
      kind: 'solid',
      noShadow: false,
      noCollide: false,
    });
    expect(classifyMeshWorldGroup('S:Walls(NOSHADOW)')).toEqual({
      kind: 'solid',
      noShadow: true,
      noCollide: false,
    });
    expect(classifyMeshWorldGroup('T:StartSpot(NOCOLLIDE)')).toEqual({
      kind: 'decal',
      noShadow: true,
      noCollide: true,
    });
    expect(classifyMeshWorldGroup('N:GOAL')).toEqual({
      kind: 'goal',
      noShadow: true,
      noCollide: false,
    });
    expect(classifyMeshWorldGroup('E:LIMIT')).toEqual({
      kind: 'limit',
      noShadow: true,
      noCollide: true,
    });
    expect(classifyMeshWorldGroup('E:NODIZZY<TIME>200</TIME>')).toEqual({
      kind: 'nodizzy',
      noShadow: true,
      noCollide: true,
    });
    expect(classifyMeshWorldGroup('E:POPOUT')).toEqual({
      kind: 'trigger',
      noShadow: true,
      noCollide: true,
    });
    expect(classifyMeshWorldGroup('N:DROPIN')).toEqual({
      kind: 'trigger',
      noShadow: true,
      noCollide: true,
    });
    expect(classifyMeshWorldGroup('E:PIPEBONK')).toEqual({
      kind: 'trigger',
      noShadow: true,
      noCollide: true,
    });
  });

  it('parses markers, splines, lights, vertices, and triangle-strip octree batches', () => {
    const raw = buildSyntheticMeshWorld();
    const parsed = parseMeshWorld(raw, 0.025);

    expect(parsed.spawn1P).toEqual({ x: 1, y: 2, z: -1 });
    expect(parsed.spawn2P[0]).toEqual({ x: 0, y: 2, z: -1 });
    expect(parsed.safeSpots).toEqual([{ x: 5, y: 1, z: -5 }]);
    expect(parsed.flags).toHaveLength(1);
    expect(parsed.flags[0]?.materials[0]?.textures).toEqual([
      'BlackCheckerFlag.png',
    ]);
    expect(parsed.splines).toHaveLength(1);
    expect(parsed.splines[0]?.name).toBe('CameraLocus');
    expect(parsed.lights).toHaveLength(1);
    expect(parsed.backgroundColor).toEqual([1, 1, 1]);
    expect(parsed.positions.length).toBe(12);
    expect(parsed.batches).toHaveLength(5);
    // BabylonJS left-handed CW triangle strip: even (0,2,1), odd (1,2,3)
    expect(parsed.batches[0]?.indices).toEqual([0, 2, 1, 1, 2, 3]);
    expect(parsed.goalBounds).toEqual({
      minX: 0,
      maxX: 1,
      minY: 0,
      maxY: 0,
      minZ: 0,
      maxZ: 1,
    });
    expect(parsed.limitMinY).toBe(0);
    expect(parsed.noDizzyBounds).toHaveLength(1);
  });

  it('throws on truncated binary input and selects nearest tier-matched SAFESPOT', () => {
    expect(() => parseMeshWorld(new Uint8Array([1, 0]))).toThrow(
      /Unexpected EOF/,
    );
    const fallback = { x: 0, y: 0, z: 0 };
    const spots = [
      { x: 10, y: 10, z: 0 },
      { x: 12, y: 0, z: 0 },
    ];
    expect(
      findNearestSafeSpot({ x: 11, y: 0.2, z: 0 }, spots, fallback),
    ).toEqual({ x: 12, y: 0, z: 0 });
    expect(findNearestSafeSpot({ x: 5, y: 5, z: 5 }, [], fallback)).toEqual(
      fallback,
    );
  });

  it('exposes Level 1 & Level 2 metadata from RaceData.xml and merges sub-meshes', () => {
    expect(HAMSTERBALL_COURSES.length).toBeGreaterThanOrEqual(2);
    expect(getHamsterballCourse(1)?.name).toBe('Beginner Race');
    expect(getHamsterballCourse(2)?.name).toBe('Intermediate Race');
    expect(getHamsterballCourse(2)?.subMeshes).toHaveLength(1);
    expect(getHamsterballCourse(999)).toBeUndefined();

    expect(getHamsterballCourse(2)?.timerSeconds).toBe(45);

    const base = parseMeshWorld(buildSyntheticMeshWorld(), 0.025);
    const merged = mergeSubMeshWorld(base, base, { x: 10, y: -5, z: 2 });
    expect(merged.positions.length).toBe(base.positions.length * 2);
    expect(merged.batches.length).toBe(base.batches.length * 2);
    const subFirstIdx = merged.batches[base.batches.length]!.indices[0]!;
    expect(subFirstIdx).toBe(base.positions.length / 3);
    expect(merged.positions[base.positions.length]).toBeCloseTo(
      base.positions[0]! + 10,
    );
  });
});
