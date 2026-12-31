import type { Patch } from "../lib/look";
import { hazePatch } from "./hazeShader";
import { leafCoat } from "./leafCoat";
import { softShadows } from "./softShadows";

/**
 * What the upgrades add to the shaders of what is lit by the sun, in the order
 * in which it is added. Asked for only when a shader is made, so that the
 * upgrades may use whatever they like of the rest of the picture.
 */
export const patches = (): readonly Patch[] => [leafCoat, softShadows, hazePatch];
