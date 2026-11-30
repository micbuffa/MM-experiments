import { createNativeMeshes } from './createNativeMesh';
// Register Mesh.createInstance for the shared native actor geometry and bubble pool.
import '@babylonjs/core/Meshes/instancedMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { HamsterballActorPose } from './hamsterballLevel3';
import type { ParsedMeshWorld } from './parseMeshWorld';

/** Scene owns shared geometry/materials and the fixed bubble pool; no observers. */
export function createHamsterballActors(
  scene: Scene,
  world: ParsedMeshWorld,
  getTexture: (name: string, decal: boolean) => Texture,
) {
  const homes = world.markers.filter((marker) =>
    marker.name.toUpperCase().startsWith('GLUEBIE'),
  );
  const source = world.gluebieMesh;
  const roots = homes.map(
    (_, index) => new TransformNode(`hb-gluebie-${index}`, scene),
  );
  if (source)
    for (const [index, batch] of source.batches.entries()) {
      if (batch.noCollide) continue;
      const mesh = new Mesh(`hb-gluebie-prototype-${index}`, scene),
        data = new VertexData();
      data.positions = source.positions;
      data.normals = source.normals;
      data.uvs = source.uvs;
      data.indices = [...batch.indices];
      data.applyToMesh(mesh);
      const material = new StandardMaterial(
          `hb-gluebie-material-${index}`,
          scene,
        ),
        d = batch.material.diffuse;
      material.diffuseColor.set(d.r, d.g, d.b);
      material.specularColor.set(0.18, 0.18, 0.18);
      if (batch.material.textures[0])
        material.diffuseTexture = getTexture(batch.material.textures[0], false);
      mesh.material = material;
      mesh.isVisible = false;
      roots.forEach((root, i) => {
        const instance = mesh.createInstance(
          `hb-gluebie-${i}-surface-${index}`,
        );
        instance.parent = root;
        instance.isVisible = true;
        instance.isPickable = false;
      });
    }
  const signRoots = world.markers
    .filter((m) => m.name.toUpperCase() === 'SIGN-TARPIT')
    .map((_, i) => new TransformNode(`hb-tar-sign-${i}`, scene));
  if (world.popupSignMesh) {
    const source = world.popupSignMesh;
    for (const [index, batch] of source.batches.entries()) {
      const mesh = new Mesh(`hb-sign-prototype-${index}`, scene),
        data = new VertexData();
      data.positions = source.positions;
      data.normals = source.normals;
      data.uvs = source.uvs;
      data.indices = [...batch.indices];
      data.applyToMesh(mesh);
      const material = new StandardMaterial(`hb-sign-material-${index}`, scene);
      material.diffuseColor.set(
        batch.material.diffuse.r,
        batch.material.diffuse.g,
        batch.material.diffuse.b,
      );
      material.specularColor.set(0.05, 0.05, 0.05);
      // Original 0x45043a replaces the sign-face material texture at runtime.
      const texture =
        index === 2 ? 'Sign-BewareTheTar.png' : batch.material.textures[0];
      if (texture) material.diffuseTexture = getTexture(texture, false);
      material.backFaceCulling = false;
      mesh.material = material;
      mesh.isVisible = false;
      signRoots.forEach((root, i) => {
        const instance = mesh.createInstance(`hb-tar-sign-${i}-face-${index}`);
        instance.parent = root;
        instance.isVisible = true;
        instance.isPickable = false;
      });
    }
  }
  const bubbleMaterial = new StandardMaterial('hb-tar-bubble-material', scene);
  bubbleMaterial.diffuseColor.set(0.055, 0.04, 0.025);
  const bubble = world.tarBubbleMesh
    ? createNativeMeshes(
        scene,
        'hb-original-tar-bubble',
        world.tarBubbleMesh,
        getTexture,
      )[0]!
    : CreateSphere(
        'hb-tar-bubble-prototype',
        { diameter: 2, segments: 10 },
        scene,
      );
  if (!world.tarBubbleMesh) bubble.material = bubbleMaterial;
  bubble.isVisible = false;
  const bubbles = world.markers.some((m) =>
    /^(TARBUBBLE|GLUEBIE)/i.test(m.name),
  )
    ? Array.from({ length: 128 }, (_, i) => {
        const instance = bubble.createInstance(`hb-tar-bubble-${i}`);
        instance.isPickable = false;
        instance.setEnabled(false);
        return instance;
      })
    : [];
  return (poses: readonly HamsterballActorPose[]) => {
    for (const root of roots) root.setEnabled(false);
    for (const root of signRoots) root.setEnabled(false);
    let used = 0;
    for (const pose of poses) {
      const mesh =
        pose.kind === 'gluebie'
          ? roots[pose.id]
          : pose.kind === 'tarSign'
            ? signRoots[pose.id]
            : bubbles[used++];
      if (!mesh) continue;
      mesh.setEnabled(true);
      mesh.position.set(pose.position.x, pose.position.y, pose.position.z);
      mesh.scaling.set(pose.scale.x, pose.scale.y, pose.scale.z);
      mesh.rotation.y = pose.yaw;
    }
    for (let i = used; i < bubbles.length; i++) bubbles[i]!.setEnabled(false);
  };
}
