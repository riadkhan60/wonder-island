/**
 * How much of the sun reaches what is being drawn: 0 in the deepest shade, 1
 * where nothing stands between. While three adds up the lights it asks the
 * picture of the shadows for it and forgets the answer. Here the answer is
 * kept, as `sunHere`, for whatever an upgrade adds after the lights.
 */
import * as THREE from "three";
import type { Shader } from "../lib/look";
import { after } from "./marks";

const LIGHTS = "#include <lights_fragment_begin>";
const BY_THREE =
  "( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0";
const ASKED = `directLight.color *= ${BY_THREE};`;

/**
 * Lets a shader keep it. `ask` is another way to find it out than that of
 * three, and `taken` how much of the light is let through because of it.
 * Whoever wants it first decides about both; the next finds it there.
 */
export function withSunHere(shader: Shader, ask = BY_THREE, taken = "sunHere"): void {
  if (shader.fragmentShader.includes("float sunHere")) return;
  const lights = THREE.ShaderChunk.lights_fragment_begin;
  if (lights.split(ASKED).length !== 2) throw new Error("Three no longer asks for the shadow of the sun in the words that are looked for here.");
  after(shader, "fragmentShader", "#include <shadowmap_pars_fragment>", "float sunHere = 1.0;");
  shader.fragmentShader = shader.fragmentShader.replace(LIGHTS, () => lights.replace(ASKED, () => `sunHere = ${ask};\n\t\tdirectLight.color *= ${taken};`));
}
