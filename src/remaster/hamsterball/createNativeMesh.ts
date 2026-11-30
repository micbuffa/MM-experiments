import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { MeshWorldGeometry } from './parseMeshWorld';

/** Scene owns all buffers/materials; texture cache remains owned by its scene. */
export function createNativeMeshes(
  scene: Scene,
  name: string,
  source: MeshWorldGeometry,
  getTexture: (name: string, decal: boolean) => Texture,
  alpha = false,
): Mesh[] {
  return source.batches.map((batch, index) => {
    const mesh = new Mesh(`${name}-${index}`, scene),
      data = new VertexData();
    data.positions = source.positions;
    data.normals = source.normals;
    data.uvs = source.uvs;
    data.indices = [...batch.indices];
    data.applyToMesh(mesh);
    const material = new StandardMaterial(`${name}-mat-${index}`, scene),
      m = batch.material;
    material.diffuseColor.set(m.diffuse.r, m.diffuse.g, m.diffuse.b);
    material.specularColor.set(m.specular.r, m.specular.g, m.specular.b);
    material.specularPower = m.power;
    material.emissiveColor.set(m.emissive.r, m.emissive.g, m.emissive.b);
    if (m.textures[0])
      material.diffuseTexture = getTexture(m.textures[0], alpha);
    material.useAlphaFromDiffuseTexture = alpha;
    material.backFaceCulling = !alpha;
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  });
}
