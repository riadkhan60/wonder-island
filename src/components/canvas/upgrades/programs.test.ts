import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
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
  return { gl: { compileAsync, extensions: { has: () => true } } as unknown as THREE.WebGLRenderer, compileAsync, keep: () => keep(), give: () => give() };
}
const passing = () => new Promise((resolve) => setTimeout(resolve, 0));

const [mesh, camera, scene] = [new THREE.Mesh(), new THREE.PerspectiveCamera(), new THREE.Scene()];

afterEach(() => void vi.useRealTimers());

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

  it("gives them a moment in a browser that cannot say whether they are there, and does not ask, which would be told in the console each time", () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const [compile, compileAsync] = [vi.fn(), vi.fn()];
    const asked: string[] = [];
    const gl = { compile, compileAsync, extensions: { has: (name: string) => asked.push(name) < 0 } } as unknown as THREE.WebGLRenderer;
    onceMade(gl, mesh, camera, scene, show);
    const unwanted = vi.fn();
    onceMade(gl, mesh, camera, scene, unwanted)();
    expect(asked[0]).toBe("KHR_parallel_shader_compile");
    expect(compileAsync).not.toHaveBeenCalled();
    expect(compile.mock.calls[0]).toEqual([mesh, camera, scene]);
    expect(show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10);
    expect(show).toHaveBeenCalledTimes(1);
    expect(unwanted).not.toHaveBeenCalled();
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
