import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { onceMade } from "./programs";

/** A renderer whose programs are there, or are given up, when it is told so. */
function renderer() {
  let [keep, give]: (() => void)[] = [];
  const compileAsync = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        [keep, give] = [resolve, () => reject(new Error("no more memory"))];
      }),
  );
  return { gl: { compileAsync } as unknown as THREE.WebGLRenderer, compileAsync, keep: () => keep(), give: () => give() };
}
const passing = () => new Promise((resolve) => setTimeout(resolve, 0));

const [mesh, camera, scene] = [new THREE.Mesh(), new THREE.PerspectiveCamera(), new THREE.Scene()];

describe("what is shown for the first time in the middle of play", () => {
  it("has its programs made in the light of the scene, and is shown when they are there", async () => {
    const { gl, compileAsync, keep } = renderer();
    const show = vi.fn();
    onceMade(gl, mesh, camera, scene, show);
    expect(compileAsync.mock.calls).toEqual([[mesh, camera, scene]]);
    await passing();
    expect(show).not.toHaveBeenCalled();
    keep();
    await passing();
    expect(show).toHaveBeenCalledTimes(1);
  });

  it("is not shown any more once nobody wants it", async () => {
    const { gl, keep } = renderer();
    const show = vi.fn();
    onceMade(gl, mesh, camera, scene, show)();
    keep();
    await passing();
    expect(show).not.toHaveBeenCalled();
  });

  it("is shown all the same where they cannot be made beforehand", async () => {
    const { gl, give } = renderer();
    const show = vi.fn();
    onceMade(gl, mesh, camera, scene, show);
    give();
    await passing();
    expect(show).toHaveBeenCalledTimes(1);
  });
});
