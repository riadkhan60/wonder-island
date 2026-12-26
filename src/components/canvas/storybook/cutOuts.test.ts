import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cutOutOf } from "@/game/storybook/things";
import type { Layer } from "@/game/world/castle/drawing";
import { WORD_ART, pictureOf } from "@/game/world/castle/pictures";
import { buildCutOut } from "./cutOuts";

const boxOf = (geometry: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);

/** How far up the page something goes; the page is measured from its top. */
const highest = ({ points }: Layer) => Math.min(...points.filter((_, i) => i % 2 === 1));

describe("pictures cut out of paper", () => {
  it("finds a word picture by its name with a star before it, and nothing else", () => {
    expect(cutOutOf("*cake")).toEqual({ name: "cake", high: 1.2, up: 0 });
    expect(cutOutOf("*moon")?.up).toBeGreaterThan(2);
    for (const none of ["cake", "*", "*teapotlid", "*constructor", "", "@olive"]) expect(cutOutOf(none), none).toBeNull();
  });

  it.each(Object.keys(WORD_ART))("cuts out %s with a white edge, and it stands where it should", (name) => {
    const cut = cutOutOf(`*${name}`)!;
    const geometry = buildCutOut(cut);
    const box = boxOf(geometry);
    expect(box.min.y).toBeCloseTo(cut.up, 3);
    expect(box.max.y).toBeCloseTo(cut.up + cut.high, 3);
    expect(box.min.x + box.max.x).toBeCloseTo(0, 3);
    // Flat, and still thick enough that no layer lies in another.
    expect(box.max.z - box.min.z).toBeLessThan(0.12);
    expect(box.max.x - box.min.x).toBeLessThan(3.6);
    // Whatever sticks out furthest on any side is the white of the paper.
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const color = geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const [x, y] = [position.getX(i), position.getY(i)];
      const outside = x < box.min.x + 1e-4 || x > box.max.x - 1e-4 || y < box.min.y + 1e-4 || y > box.max.y - 1e-4;
      if (outside) expect(Math.min(color.getX(i), color.getY(i), color.getZ(i))).toBeGreaterThan(0.9);
    }
    expect(geometry.index!.count / 3).toBeLessThan(6000);
    // It stands on its feet: what is painted at the top of the drawing is at the top here.
    const { layers } = pictureOf(name);
    const top = Math.min(...layers.map(highest));
    const tops = layers.filter((layer) => highest(layer) < top + 4).map(({ colour }) => new THREE.Color(colour).getHexString());
    let [best, at] = [-Infinity, 0];
    // The paper is the only thing that is quite white.
    for (let i = 0; i < position.count; i++) if (position.getY(i) > best && color.getX(i) + color.getY(i) + color.getZ(i) < 2.999) [best, at] = [position.getY(i), i];
    expect(tops).toContain(new THREE.Color(color.getX(at), color.getY(at), color.getZ(at)).getHexString());
  });
});
