import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { drawPicture, Picture, steps } from "./Picture";

const set = vi.hoisted(() => ({ strengths: null as unknown as Strengths, frames: [] as { run: (state: unknown) => void; order: number }[] }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("@react-three/fiber", () => ({ useFrame: (run: (state: unknown) => void, order = 0) => void set.frames.push({ run, order }) }));

const [scene, camera] = [new THREE.Scene(), new THREE.PerspectiveCamera()];

/** A renderer that writes down what it is asked for. Each picture it draws counts ten calls. */
function renderer() {
  const did: string[] = [];
  const info = { autoReset: true, render: { calls: 0 }, reset: () => ((info.render.calls = 0), void did.push("count from nothing")) };
  const gl = {
    info,
    render: () => {
      if (info.autoReset) info.reset();
      info.render.calls += 10;
      did.push("draw");
    },
  };
  return { gl: gl as unknown as THREE.WebGLRenderer, did, info };
}

/** The frames that are asked for while the upgrades are this strong. */
function framesWith(strengths: Strengths) {
  set.strengths = strengths;
  set.frames = [];
  renderToStaticMarkup(createElement(Picture));
  return set.frames;
}

afterEach(() => {
  steps.before = null;
  steps.draw = null;
});

describe("a picture drawn in steps", () => {
  it("is drawn the plain way, once, when no upgrade has a step of its own", () => {
    const { gl, did } = renderer();
    drawPicture(gl, scene, camera);
    expect(did).toEqual(["count from nothing", "draw"]);
  });

  it("has what an upgrade does before it done first, and its own way of drawing last", () => {
    const { gl, did } = renderer();
    steps.before = (own, inScene, by) => did.push(own === gl && inScene === scene && by === camera ? "mirror" : "?");
    steps.draw = (own) => (did.push("glow"), own.render(scene, camera));
    drawPicture(gl, scene, camera);
    expect(did).toEqual(["count from nothing", "mirror", "glow", "draw"]);
  });

  it("counts all that is drawn for it, the mirrored picture as well, and leaves the counting as it was", () => {
    const { gl, info } = renderer();
    steps.before = (own) => own.render(scene, camera);
    steps.draw = (own) => (own.render(scene, camera), own.render(scene, camera));
    drawPicture(gl, scene, camera);
    expect(info.render.calls).toBe(30);
    expect(info.autoReset).toBe(true);
  });

  it("counts on as before even when a step fails", () => {
    const { gl, info } = renderer();
    steps.before = () => {
      throw new Error("no water");
    };
    expect(() => drawPicture(gl, scene, camera)).toThrow("no water");
    expect(info.autoReset).toBe(true);
  });
});

describe("whether the picture is taken out of the hands of the frame loop", () => {
  it("is asked on every island and all through the last chapter", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    expect(scene).toMatch(/\)\}\s*<CameraControls \/>\s*<Picture \/>\s*<\/>/);
  });

  it("is so only while the mirror or the light that spills over is on", () => {
    expect(framesWith(NO_UPGRADES)).toHaveLength(0);
    expect(framesWith(STRENGTHS.medium)).toHaveLength(0);
    expect(framesWith({ ...NO_UPGRADES, planarReflection: 2 })).toHaveLength(1);
    expect(framesWith({ ...NO_UPGRADES, emissiveBloom: 2 })).toHaveLength(1);
    const [frame] = framesWith(STRENGTHS.high);
    // A number over 0 is what tells the frame loop not to draw by itself.
    expect(frame.order).toBeGreaterThan(0);
    const { gl, did } = renderer();
    frame.run({ gl, scene, camera });
    expect(did).toEqual(["count from nothing", "draw"]);
  });
});
