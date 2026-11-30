import { expect, it } from 'vitest';
import { parseNativeMesh } from './parseNativeMesh';
function fixture() {
  const bytes: number[] = [];
  const u = (value: number) => {
    const a = new Uint8Array(4);
    new DataView(a.buffer).setUint32(0, value, true);
    bytes.push(...a);
  };
  const f = (value: number) => {
    const a = new Uint8Array(4);
    new DataView(a.buffer).setFloat32(0, value, true);
    bytes.push(...a);
  };
  const str = (s: string) => {
    u(s.length);
    bytes.push(...new TextEncoder().encode(s));
  };
  u(1);
  str('Splotch');
  [10, 0, 0].forEach(f);
  for (let i = 0; i < 16; i++) f(i % 4 === 3 ? 1 : 0.5);
  f(25);
  u(0);
  u(1);
  str('Tar.png');
  u(1);
  u(2);
  for (const [x, z] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ])
    [x!, 0, z!, 0, 1, 0, x!, z!].forEach(f);
  [0, 0, 0, 1, 0, 1].forEach(f);
  return new Uint8Array(bytes);
}
it('decodes materials, translated positions, UV orientation and alternating strip winding', () => {
  const mesh = parseNativeMesh(fixture(), 1);
  expect([...mesh.positions.slice(0, 6)]).toEqual([10, 0, 0, 11, 0, 0]);
  expect(mesh.batches[0]!.indices).toEqual([0, 2, 1, 1, 2, 3]);
  expect(mesh.batches[0]!.material.textures).toEqual(['Tar.png']);
  expect([...mesh.uvs.slice(0, 4)]).toEqual([0, 1, 1, 1]);
});
it('rejects corrupt, truncated and extended data', () => {
  const b = fixture();
  expect(() => parseNativeMesh(b.slice(0, 20))).toThrow();
  expect(() => parseNativeMesh(new Uint8Array([...b, 0]))).toThrow(/trailing/);
  const huge = b.slice();
  new DataView(huge.buffer).setUint32(0, 10000, true);
  expect(() => parseNativeMesh(huge)).toThrow(/object count/);
  for (const offset of [b.length - 24 - 128 - 8, b.length - 24 - 128 - 4]) {
    const invalid = b.slice();
    new DataView(invalid.buffer).setUint32(offset, 0xffffffff, true);
    expect(() => parseNativeMesh(invalid)).toThrow();
  }
  for (const offset of [15, b.length - 56]) {
    const c = b.slice();
    new DataView(c.buffer).setFloat32(offset, NaN, true);
    expect(() => parseNativeMesh(c)).toThrow();
  }
});
