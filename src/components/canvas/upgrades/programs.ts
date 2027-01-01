import type * as THREE from "three";

/** With this a browser can say whether a program is there without keeping the game waiting for it. */
const TELLS = "KHR_parallel_shader_compile";
/** A browser that cannot gets so many milliseconds for it, as three gives it. */
const MOMENT = 10;

/**
 * Has the graphics card make the programs that `what` is drawn with, in the
 * light of `scene`, and calls `show` when they are there. A picture that needs
 * a program which has not been made yet has to wait for it, and the game waits
 * with it; made beforehand, it is made beside the game wherever the browser
 * can do that. Gives a way to want it no longer.
 */
export function onceMade(gl: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, show: () => void): () => void {
  let wanted = true;
  const then = () => {
    if (wanted) show();
  };
  if (gl.extensions.has(TELLS)) {
    // Where that fails the picture has to wait after all.
    gl.compileAsync(what, camera, scene).then(then, then);
  } else {
    gl.compile(what, camera, scene);
    setTimeout(then, MOMENT);
  }
  return () => {
    wanted = false;
  };
}
