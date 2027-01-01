import type { WebGLRenderer } from "three";

/** What a browser offers that can be told which corner to take. TypeScript does not know it yet. */
interface CornerChoice {
  readonly FIRST_VERTEX_CONVENTION_WEBGL: number;
  provokingVertexWEBGL(corner: number): void;
}

/**
 * Some numbers go from the corners of a triangle to its dots as they are and
 * are not mixed on the way: what a thing is made of, for one. WebGL takes them
 * from the last of the three corners. The chips of iPads, iPhones and Macs
 * only take the first one, and there the browser has to turn round the corners
 * of every single thing before it can be drawn. All three corners hand on the
 * same in this game, or it does not matter which of them counts; so a browser
 * that can be told to take the first one is told so. That is forgotten when a
 * phone takes the graphics away for a while, and is said again when they are
 * back. Returns what ends that.
 */
export function takeFirstCorner(gl: Pick<WebGLRenderer, "domElement" | "getContext">): () => void {
  const choose = () => {
    const choice = gl.getContext().getExtension("WEBGL_provoking_vertex") as CornerChoice | null;
    choice?.provokingVertexWEBGL(choice.FIRST_VERTEX_CONVENTION_WEBGL);
  };
  choose();
  gl.domElement.addEventListener("webglcontextrestored", choose);
  return () => gl.domElement.removeEventListener("webglcontextrestored", choose);
}
