import type { Patch } from "../lib/look";
import { glowPatch } from "./glowShader";
import { hazePatch } from "./hazeShader";
import { leafCoat } from "./leafCoat";
import { softShadows } from "./softShadows";
import { strokes } from "./strokeShader";
import { sunlitLeaves } from "./sunlitLeaves";

/**
 * What the upgrades add to the shaders of what is lit by the sun, in the order
 * in which it is added: the strokes of the brush leave a crown alone that has
 * leaves painted on it, the sun shines through these leaves in the colour they
 * have then, the haze lies over all there is, and the glow shines through as
 * much of it as is left. Asked for only when a shader is made, so
 * that the upgrades may use whatever they like of the rest of the picture.
 */
export const patches = (): readonly Patch[] => [leafCoat, strokes, softShadows, sunlitLeaves, hazePatch, glowPatch];
