/** The bright spot a light makes on something shiny. */
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/ShadersInclude/lightFragment';

const MADE = ['info.specular=computeAnisotropicSpecularLighting(', 'info.specular=computeSpecularLighting('], COAT = 'info.clearCoat=computeClearCoatLighting(';
const WAS = 'diffuse{X}.rgb);', OWN = 'light{X}.vLightSpecular.rgb);';

/**
 * Babylon draws the spot on a finished surface, and on the lacquer over it, in the light's main colour and never looks at its `specular`. So the sun behind cloud,
 * which has none, still left white streaks along every fold of a bonnet. Call this before any shader is built.
 */
export function ownGlint(store: Record<string, string> = ShaderStore.IncludesShadersStore): void {
  const code = store.lightFragment ?? '';
  if (code.includes(OWN) && code.includes(`${COAT}preInfo`) && code.includes('vec3(0.0));//none')) return;
  const lines = code.split('\n'), find = (start: string) => { const i = lines.findIndex((l) => l.startsWith(start) && l.endsWith(WAS)); if (i < 0) throw new Error('Babylon changed how it lights a shiny surface: check glint.ts'); return i; };
  for (const i of MADE.map(find)) lines[i] = lines[i]!.replace(WAS, OWN);
  const i = find(COAT), coat = lines[i]!; // when no light has a spot at all, Babylon does not pass the colours on, and what is there is left over from before
  lines[i] = `#ifdef SPECULARTERM\n${coat.replace(WAS, OWN)}\n#else\n${coat.replace(WAS, 'vec3(0.0));//none')}\n#endif`;
  store.lightFragment = lines.join('\n');
}
