import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

/** Scene/material-owned. Native0x47eccd: attenuation(0, .04, 0), range400.
 * Source distances are world distances / .025. The native diffuse is(10,10,0).
 * StandardMaterial otherwise uses a linear fade, which lights too much terrain.
 */
export class NeonLightFalloff extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'NeonLightFalloff', 200, {}, true, true);
  }

  override getClassName(): string {
    return 'NeonLightFalloff';
  }

  override getCustomCode(
    shaderType: string,
  ): { [point: string]: string } | null {
    if (shaderType !== 'fragment') return null;
    // The pinned Babylon9.33.2 StandardMaterial point-light calculation.
    return {
      '!attenuation=max\\(0\\.,1\\.0-length\\(direction\\)/range\\);':
        'attenuation=length(direction)>range ? 0.0 : 1.0/max(1.6*length(direction),0.0001);',
    };
  }
}
