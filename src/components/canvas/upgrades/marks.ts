/** What the upgrades have in common when they add their parts to a shader. */
import type { Shader } from "../lib/look";
import { SURFACE_ROOM, SURFACES, type Surface } from "../lib/surfaces";

/** Puts a piece into one half of a shader, right after a place in it, which has to be there. */
export function after(shader: Shader, half: "vertexShader" | "fragmentShader", place: string, piece: string): void {
  if (!shader[half].includes(place)) throw new Error(`There is no ${place} in this shader to put anything after.`);
  shader[half] = shader[half].replace(place, () => `${place}\n${piece}`);
}

const among = (made: string, these: readonly Surface[]) => `( ${these.map((surface) => `abs( ${made} - ${SURFACES.indexOf(surface)}.0 ) < 0.5`).join(" || ")} )`;

/** The question, in a shader that has its marks, whether what it draws is made of one of these. */
export const isMade = (...these: readonly Surface[]): string => among("vMade", these);
/** The same about a corner, for the vertex shader. */
export const cornerIsMade = (...these: readonly Surface[]): string => among(`mod( made.x, ${SURFACE_ROOM}.0 )`, these);

/** Tells a shader what it is drawing: `vMade` is the number of the surface (see `lib/surfaces.ts`), 0 where nobody has said. However many upgrades ask for it, it is told once. */
export function withMarks(shader: Shader): void {
  if (shader.vertexShader.includes("varying float vMade;")) return;
  after(shader, "vertexShader", "#include <common>", "attribute vec4 made;\nflat varying float vMade;");
  after(shader, "vertexShader", "#include <fog_vertex>", `vMade = mod( made.x, ${SURFACE_ROOM}.0 );`);
  after(shader, "fragmentShader", "#include <common>", "flat varying float vMade;");
}
