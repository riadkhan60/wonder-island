import { describe, expect, it } from "vitest";
import { startPhotoFlight, photoField } from "@/game/logic/photoFlight";
import { newShot } from "../peaks/shots";
import { BASE_HEIGHT } from "@/game/world/airfield/terrain";
import { apart, shown } from "@/test/colours";
import { bounds, corners, facesOf, lookingDownOn, triangles } from "@/test/models";
import { SCREENS, seen } from "@/test/screen";
import { lowShot } from "./lowShots";
import { PAINT } from "./palette";
import { buildCorner, buildSheet, CORNER, cornerTurn, lifted, LIFTED } from "./photoPieces";

describe("a corner of the frame", () => {
  const model = buildCorner();
  const at = lookingDownOn(facesOf(model));

  it("is two white arms that meet, with a dark rim all round, so that it shows on grass, on sand and on water", () => {
    const { arm, half, rim } = CORNER;
    expect(at(half * 0.3, half * 0.3)?.is(PAINT.white)).toBe(true);
    for (let along = 0.2; along < arm; along += 0.2) {
      for (const side of [-0.8, 0, 0.8]) {
        expect(at(along, side * half)?.is(PAINT.white), `${along} ${side}`).toBe(true);
        expect(at(side * half, along)?.is(PAINT.white), `${along} ${side}`).toBe(true);
      }
      expect(at(along, -half - rim / 2)?.is(PAINT.navy)).toBe(true);
      expect(at(-half - rim / 2, along)?.is(PAINT.navy)).toBe(true);
    }
    expect(at(arm + half + rim / 2, 0)?.is(PAINT.navy)).toBe(true);
    // Between the arms there is nothing: that is what is in the picture.
    expect(at(half + rim + 0.2, half + rim + 0.2)).toBeNull();
    expect(at(arm, arm)).toBeNull();
    expect(apart(shown(PAINT.white), shown(PAINT.navy))).toBeGreaterThan(0.4);
  });

  it("is flat, looks up, and costs next to nothing", () => {
    const { min, max } = bounds(corners(model));
    expect(max.y - min.y).toBeLessThan(0.2);
    for (const face of facesOf(model)) expect(face.looks.y).toBeGreaterThan(0.99);
    expect(triangles(model)).toBeLessThan(90);
  });

  it("can be turned to be any of the four", () => {
    const { arm } = CORNER;
    const arms = [0, 1, 2, 3].map((i) => {
      const { yaw, east, south } = cornerTurn(i);
      const turned = buildCorner().rotateY(yaw);
      const { min, max } = bounds(corners(turned));
      // The arms run from the corner to the inside of the square.
      expect(east < 0 ? max.x : -min.x).toBeGreaterThan(arm);
      expect(south < 0 ? max.z : -min.z).toBeGreaterThan(arm);
      expect(east < 0 ? -min.x : max.x).toBeLessThan(1);
      expect(south < 0 ? -min.z : max.z).toBeLessThan(1);
      return `${east} ${south}`;
    });
    expect(new Set(arms).size).toBe(4);
  });
});

describe("the light in the frame", () => {
  it("fills a square from -1 to 1", () => {
    const { min, max } = bounds(corners(buildSheet()));
    expect([min.x, max.x, min.z, max.z]).toEqual([-1, 1, -1, 1]);
    expect(triangles(buildSheet())).toBe(2);
    for (const face of facesOf(buildSheet())) expect(face.looks.y).toBeCloseTo(1, 6);
  });
});

describe("what is drawn high over the ground it seems to lie on", () => {
  it("is seen just where it would be down there, on every screen, and under Buttercup", () => {
    const out = { x: 0, y: 0, z: 0, size: 0 };
    for (const round of [1, 2, 3]) {
      expect(LIFTED).toBeLessThan(photoField(round).height - 0.5);
      expect(LIFTED).toBeGreaterThan(20);
      for (const [width, height] of SCREENS) {
        const aspect = width / height;
        const state = startPhotoFlight(round, 1, 0);
        const shot = lowShot({ id: "spotting", state }, width, height, newShot());
        const at = { x: state.plane.x + 5, z: state.plane.z - 4 };
        lifted(shot, at, out);
        expect(out.y).toBe(LIFTED);
        expect(shot.y).toBeGreaterThan(LIFTED + 8);
        const half = 7;
        for (const i of [0, 1, 2, 3]) {
          const { east, south } = cornerTurn(i);
          const down = seen({ x: at.x + east * half, y: BASE_HEIGHT, z: at.z + south * half }, shot, aspect);
          const up = seen({ x: out.x + east * half * out.size, y: out.y, z: out.z + south * half * out.size }, shot, aspect);
          expect(up.x).toBeCloseTo(down.x, 6);
          expect(up.y).toBeCloseTo(down.y, 6);
          expect(up.far).toBeLessThan(down.far);
        }
      }
    }
  });

  it("is seen there too while the camera still comes up from behind Milo to where it looks down from: in front of it, and never as large as the screen", () => {
    const out = { x: 0, y: 0, z: 0, size: 0 };
    for (const height of [3, 6, 12, 20, 24, 24.8, 25, 27, 30, 40, 60]) {
      const eye = { x: 4, y: height, z: 40 };
      const at = { x: 9, z: 12 };
      lifted(eye, at, out);
      expect(out.y, `${height}`).toBeGreaterThan(BASE_HEIGHT);
      expect(out.y, `${height}`).toBeLessThanOrEqual(LIFTED);
      expect(out.size, `${height}`).toBeGreaterThan(0.3);
      expect(out.size, `${height}`).toBeLessThan(1);
      // On the straight way from the eye to the place on the ground.
      expect((out.x - eye.x) / (at.x - eye.x)).toBeCloseTo((out.y - eye.y) / (BASE_HEIGHT - eye.y), 9);
      expect((out.z - eye.z) / (at.z - eye.z)).toBeCloseTo((out.y - eye.y) / (BASE_HEIGHT - eye.y), 9);
      expect(out.size).toBeCloseTo((out.y - eye.y) / (BASE_HEIGHT - eye.y), 9);
    }
  });
});
