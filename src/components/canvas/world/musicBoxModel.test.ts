import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { MUSIC_BOX_COLOURS } from "../lib/palette";
import { MUSIC_BOX_SIZE, buildMusicBox, buildNote } from "./musicBoxModel";

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

describe.each(WORLD_IDS.map((id) => [id] as const))("the music box of %s", (world) => {
  const models = buildMusicBox(world);

  it("is painted, ready for the scenery material", () => {
    for (const [name, geometry] of Object.entries(models)) {
      expect(geometry.attributes.color, name).toBeDefined();
      expect(geometry.attributes.traits, name).toBeDefined();
      expect(geometry.attributes.normal, name).toBeDefined();
    }
  });

  it("stays small: one box costs less than a single tree", () => {
    expect(triangles(models.body) + triangles(models.crank) + triangles(models.star)).toBeLessThan(2500);
  });

  it("stands on the ground and fits in its corner: about a step wide, and lower than Milo's ears with the lid open", () => {
    const body = bounds(models.body);
    expect(body.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(body.min.y).toBeLessThan(0.02);
    expect(Math.max(-body.min.x, body.max.x)).toBeLessThan(0.5);
    expect(Math.max(-body.min.z, body.max.z)).toBeLessThan(0.5);
    expect(body.max.y).toBeLessThan(1.3);
  });

  it("props its lid open behind the box, out of the way of the star", () => {
    const body = bounds(models.body);
    expect(body.max.y).toBeGreaterThan(MUSIC_BOX_SIZE.height + 0.45);
    expect(body.min.z).toBeLessThan(-MUSIC_BOX_SIZE.halfDepth);
  });

  it("has a crank that sticks out of its right-hand side, and a star that spins about its own middle", () => {
    const crank = bounds(models.crank);
    expect(crank.min.x).toBeGreaterThanOrEqual(-0.01);
    expect(crank.max.x).toBeGreaterThan(0.2);
    const star = bounds(models.star);
    const middle = star.getCenter(new THREE.Vector3());
    expect(Math.abs(middle.x)).toBeLessThan(0.01);
    expect(star.max.y - star.min.y).toBeLessThan(0.45);
  });
});

describe("the music boxes", () => {
  it("come in a colour of their own in every world", () => {
    const colours = WORLD_IDS.map((id) => MUSIC_BOX_COLOURS[id][1]);
    expect(new Set(colours).size).toBe(WORLD_IDS.length);
  });
});

describe("the notes that float up from a music box", () => {
  const note = buildNote();

  it("are flat, and turn about their middle to face the camera", () => {
    const b = bounds(note);
    expect(b.max.z - b.min.z).toBeLessThan(1e-6);
    expect(Math.abs(b.min.x + b.max.x)).toBeLessThan(1e-6);
    expect(Math.abs(b.min.y + b.max.y)).toBeLessThan(1e-6);
  });

  it("are taller than wide, about half a step tall, and cheap to draw", () => {
    const b = bounds(note);
    expect(b.max.y - b.min.y).toBeGreaterThan(b.max.x - b.min.x);
    expect(b.max.y - b.min.y).toBeGreaterThan(0.4);
    expect(b.max.y - b.min.y).toBeLessThan(0.6);
    expect(triangles(note)).toBeLessThan(60);
  });
});
