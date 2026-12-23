import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { STORIES, WORDS } from "@/game/logic/storyWords";
import { INKS, areaOf, layersOf, type Layer } from "@/game/world/castle/drawing";
import { pictureOf } from "@/game/world/castle/pictures";
import { storyPictureOf } from "@/game/world/castle/storyPictures";
import { facesOf, paintedIn, triangles } from "@/test/models";
import { LIFT, pictureCard } from "./pictureModel";
import { quiet, whole } from "./shade";

const every = [...WORDS.map((word) => [word, pictureOf(word)] as const), ...STORIES.flatMap((story) => story.lines.map((line, at) => [line, storyPictureOf(story.id, at)] as const))];

/** How much of a card each level of it covers, from the card itself up, with a card a hundred wide. */
function covered(card: THREE.BufferGeometry): Map<number, number> {
  const at = card.attributes.position;
  const index = card.index!;
  const levels = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k));
    const area = ((at.getX(b) - at.getX(a)) * (at.getY(c) - at.getY(a)) - (at.getY(b) - at.getY(a)) * (at.getX(c) - at.getX(a))) / 2;
    // Every triangle looks at whoever stands in front of the card, but for slivers too thin to have a side.
    expect(area).toBeGreaterThan(-1e-3);
    const level = Math.round(at.getZ(a) / (LIFT * 100));
    levels.set(level, (levels.get(level) ?? 0) + area);
  }
  return levels;
}

describe("a picture as a card in the scene", () => {
  const disc: Layer[] = layersOf("disc red 50 30 20\nbox blue 0 80 100 20", {});

  it("is as big as asked, with its middle at the origin, and looks along +z", () => {
    const card = pictureCard({ tone: "#cdebd3", layers: disc }, 2);
    card.computeBoundingBox();
    const { min, max } = card.boundingBox!;
    expect([min.x, min.y, max.x, max.y].map((v) => Number(v.toFixed(3)))).toEqual([-1, -1, 1, 1]);
    expect(min.z).toBe(0);
    expect(max.z).toBeCloseTo(2 * 2 * LIFT, 6);
    for (const { looks } of facesOf(card)) expect(looks.z).toBeCloseTo(1, 5);
    // What is high on the page is high on the card.
    const red = paintedIn(card, INKS.red);
    expect(Math.min(...red.map((p) => p.y))).toBeCloseTo(0, 1);
    expect(Math.max(...red.map((p) => p.y))).toBeCloseTo(0.8, 1);
  });

  it("covers each shape of every picture whole, one a hair in front of the other", () => {
    for (const [name, picture] of every) {
      const levels = covered(pictureCard(picture, 100));
      picture.layers.forEach((layer, i) => expect(Math.abs((levels.get(i + 1) ?? 0) - Math.abs(areaOf(layer))), `${name}, shape ${i}`).toBeLessThan(0.02));
      expect(levels.size, name).toBe(picture.layers.length + 1);
    }
  }, 30_000);

  it("costs little enough for a dozen to be up at once", () => {
    const costs = every.map(([, picture]) => triangles(pictureCard(picture, 1)));
    expect(Math.max(...costs)).toBeLessThan(1200);
    expect(costs.reduce((a, b) => a + b, 0) / costs.length).toBeLessThan(450);
  }, 30_000);

  it("can be joined to painted parts", () => {
    const card = pictureCard(pictureOf("cat"), 1);
    expect(triangles(whole(quiet([card, pictureCard(pictureOf("dog"), 1)])))).toBeGreaterThan(triangles(card));
  });
});
