/** The eyelids of whoever is asleep: over both their eyes, in the colour of their face, with a line of lashes along the edge. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { passenger } from "@/game/chapter/cast";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { bounds, corners, facesOf, paintedIn, triangles } from "@/test/models";
import { MILO } from "../lib/palette";
import { lookKey, lookOf, type Look } from "./everybody";
import { Lids, lidsOf } from "./lids";

/** One of everybody who is drawn alike and may fall asleep. */
const EACH = [...new Map(WALKERS.map(({ who }) => [lookKey(who), who])).values()];
const looks = new Map<string, Look>(EACH.map((who) => [who.id, lookOf(who)]));
const EYES = [MILO.eye, "#2b2430"];
/** The corners of their eyes: a friend's are apart from the rest of them, and the ponies have some white round theirs. */
const eyesOf = ({ body, eyes }: Look): THREE.Vector3[] => {
  if (eyes) return corners(eyes.shape).map((p) => p.add(new THREE.Vector3(...eyes.at)));
  const dark = paintedIn(body, ...EYES);
  return [...dark, ...paintedIn(body, "#fffdf8").filter((p) => dark.some((eye) => eye.distanceTo(p) < 0.03))];
};

/** What is drawn of the lids of somebody who stands at the origin: every face of them. */
function drawn(look: Look, shut: number): THREE.Triangle[] {
  const lids = new Lids(4);
  lids.begin();
  lids.put(new THREE.Matrix4(), lidsOf(look)!, shut);
  lids.end();
  const matrix = new THREE.Matrix4();
  const faces = Array.from({ length: lids.mesh.count }, (_, i) => {
    lids.mesh.getMatrixAt(i, matrix);
    const own = matrix.clone();
    return facesOf(lids.mesh.geometry).map(({ corners: [a, b, c] }) => new THREE.Triangle(...([a, b, c].map((p) => p.clone().applyMatrix4(own)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3])));
  }).flat();
  lids.dispose();
  return faces;
}

describe("the eyelids of whoever is asleep", () => {
  it("go down over both eyes of everybody, so that nothing of them is to be seen from in front of it, from either side or from above", () => {
    // None of them straight along an edge of the lid.
    const from = [
      [0.013, 0.007, 1],
      [0.5, 0.21, 1],
      [-0.49, 0.2, 1],
      [0.017, 0.9, 1],
    ];
    const spot = new THREE.Vector3();
    const faults: string[] = [];
    for (const who of EACH) {
      const look = looks.get(who.id)!;
      const lids = drawn(look, 1);
      expect(lids.length, who.id).toBeGreaterThan(0);
      const eyes = eyesOf(look);
      const box = bounds(eyes);
      expect(eyes.length, who.id).toBeGreaterThan(80);
      expect(box.min.x, who.id).toBeCloseTo(-box.max.x, 2);
      const skin = facesOf(look.body).filter(({ middle }) => middle.distanceTo(new THREE.Vector3(Math.sign(middle.x) * box.max.x, (box.min.y + box.max.y) / 2, box.max.z)) < 0.3);
      const hides = (some: readonly THREE.Triangle[], ray: THREE.Ray) => some.some(({ a, b, c }) => ray.intersectTriangle(a, b, c, false, spot));
      const head = look.eyes ? skin.map(({ corners: [a, b, c] }) => new THREE.Triangle(a, b, c)) : [];
      const { yaw } = lidsOf(look)!;
      const bare = from.map(([x, y, z]) => {
        const ways = [-1, 1].map((side) => new THREE.Vector3(x, y, z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), side * yaw));
        return eyes.filter((eye) => ![lids, head].some((some) => hides(some, new THREE.Ray(eye, ways[eye.x > 0 ? 1 : 0])))).length;
      });
      if (bare.some((spots) => spots > 0)) faults.push(`${who.id}: ${bare} spots of an eye`);
      // And they are no goggles.
      const over = bounds(lids.flatMap(({ a, b, c }) => [a, b, c]));
      if (over.max.y - over.min.y > 1.45 * (box.max.y - box.min.y)) faults.push(`${who.id} has lids ${(over.max.y - over.min.y).toFixed(2)} high`);
      if (over.max.z - box.max.z > 0.6 * (box.max.y - box.min.y)) faults.push(`${who.id} has lids that stand out ${(over.max.z - box.max.z).toFixed(2)}`);
    }
    expect(faults).toEqual([]);
  });

  it("have the colour that is to be seen of their face round the eye, and not that of their pink cheeks or of the hat over it", () => {
    const faults: string[] = [];
    const spot = new THREE.Vector3();
    for (const who of EACH) {
      const look = looks.get(who.id)!;
      const { at, yaw, size, colour } = lidsOf(look)!;
      const turn = new THREE.Matrix4().makeRotationY(yaw).setPosition(...at);
      const ahead = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const near = facesOf(look.body).filter(({ middle }) => middle.distanceTo(new THREE.Vector3(...at)) < 0.5);
      // From in front of the eye, at its sides and over it: whatever comes first is what is seen there.
      const seen = [0, 30, 60, 90, 120, 150, 180].map((degrees) => {
        const turned = (degrees * Math.PI) / 180;
        const from = new THREE.Vector3(0.75 * size[0] * Math.cos(turned), 0.75 * size[1] * Math.sin(turned), 0.9 * size[2]).applyMatrix4(turn);
        const ray = new THREE.Ray(from, ahead.clone().negate());
        let [far, first]: [number, THREE.Color | null] = [Infinity, null];
        for (const { corners: [a, b, c], colour: paint } of near) {
          if (ray.intersectTriangle(a, b, c, false, spot) && spot.distanceTo(from) < far) [far, first] = [spot.distanceTo(from), paint];
        }
        return first;
      });
      const alike = seen.filter((paint) => paint && Math.abs(paint.r - colour.r) + Math.abs(paint.g - colour.g) + Math.abs(paint.b - colour.b) < 0.2).length;
      if (alike < 3) faults.push(`${who.id} has lids of ${colour.getHexString()}, with ${seen.map((paint) => paint?.getHexString() ?? "nothing")} round the eye`);
      if (EYES.some((hex) => new THREE.Color(hex).getHexString() === colour.getHexString())) faults.push(`${who.id} has lids like an eye`);
    }
    expect(faults).toEqual([]);
    // The peak of her blue cap is all round Nell's eyes, and in front of them. Hers are white, as her head is.
    expect(Math.min(...lidsOf(looks.get("nell")!)!.colour.toArray())).toBeGreaterThan(0.8);
  });

  it("have a dark line along their edge, bowed down as it is in sleep, before the lid and in few triangles", () => {
    const { mesh } = new Lids(2);
    const faces = facesOf(mesh.geometry);
    const lashes = faces.filter((face) => face.is(MILO.eye));
    const lid = faces.filter((face) => face.is("#ffffff"));
    expect(lashes.length + lid.length).toBe(faces.length);
    for (const { looks: way } of faces) expect(way.z).toBeGreaterThan(-0.35);
    const line = lashes.flatMap((face) => face.corners);
    const middle = line.filter((p) => Math.abs(p.x) < 0.05);
    const ends = line.filter((p) => Math.abs(p.x) > 0.35);
    const height = (some: THREE.Vector3[]) => some.reduce((sum, p) => sum + p.y, 0) / some.length;
    expect(height(middle)).toBeLessThan(height(ends) - 0.1);
    expect(height(ends)).toBeLessThan(0);
    // From in front there is nothing between it and whoever looks.
    const spot = new THREE.Vector3();
    for (const { middle: p } of lashes) expect(lid.some(({ corners: [a, b, c] }) => new THREE.Ray(p, new THREE.Vector3(0, 0, 1)).intersectTriangle(a, b, c, false, spot))).toBe(false);
    expect(triangles(mesh.geometry)).toBeLessThanOrEqual(34);
  });

  it("come down from the top: half shut they hide the upper half of the eye and leave the lower one", () => {
    const look = looks.get("dottie")!;
    const box = bounds(eyesOf(look));
    const reach = (shut: number) => {
      const all = bounds(drawn(look, shut).flatMap(({ a, b, c }) => [a, b, c]));
      return { top: all.max.y, foot: all.min.y };
    };
    const [half, whole] = [reach(0.5), reach(1)];
    expect(half.top).toBeCloseTo(whole.top, 2);
    expect(half.top).toBeGreaterThan(box.max.y);
    expect(half.foot).toBeCloseTo((box.min.y + box.max.y) / 2, 2);
    expect(whole.foot).toBeLessThan(box.min.y);
  });

  it("are there twice for each, one the mirror image of the other, wherever they are and however they lie; and none for whoever is wide awake", () => {
    const lids = new Lids(4);
    const look = looks.get("dottie")!;
    const own = lidsOf(look)!;
    const lies = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.2, 1.1, -0.1, "YXZ")).setPosition(3, 0.4, -7);
    lids.begin();
    lids.put(lies, own, 1);
    lids.put(new THREE.Matrix4(), own, 0);
    lids.end();
    expect(lids.mesh.count).toBe(2);
    const matrix = new THREE.Matrix4();
    const places = [0, 1].map((i) => {
      lids.mesh.getMatrixAt(i, matrix);
      return new THREE.Vector3().setFromMatrixPosition(matrix);
    });
    const should = [1, -1].map((side) => new THREE.Vector3(side * own.at[0], own.at[1], own.at[2]).applyMatrix4(lies));
    for (const place of should) expect(Math.min(...places.map((is) => is.distanceTo(place)))).toBeLessThan(1e-6);
    const colour = new THREE.Color();
    lids.mesh.getColorAt(1, colour);
    expect(colour.getHexString()).toBe(own.colour.getHexString());
    // The next picture has nobody asleep in it.
    lids.begin();
    lids.end();
    expect(lids.mesh.count).toBe(0);
    // There is no room for a third pair, and nothing breaks.
    lids.begin();
    for (let i = 0; i < 5; i++) lids.put(lies, own, 1);
    lids.end();
    expect(lids.mesh.count).toBe(4);
    let gone = 0;
    lids.mesh.geometry.addEventListener("dispose", () => gone++);
    lids.dispose();
    expect(gone).toBe(1);
  });

  it("look where the eye looks: ahead, but for the ponies', which are at the sides of their heads", () => {
    for (const who of EACH) {
      const { yaw } = lidsOf(looks.get(who.id)!)!;
      if (who.id.startsWith("pony-")) {
        expect(yaw, who.id).toBeGreaterThan(0.6);
        expect(yaw, who.id).toBeLessThan(1.5);
      } else expect(Math.abs(yaw), who.id).toBeLessThan(0.5);
    }
  });

  it("knows a friend by the eyes they blink with, and a little one by those in their face", () => {
    for (const id of ["dottie", "pip", "lamb-blue-1", "skip"]) {
      const look = lookOf(passenger(id));
      const box = bounds(eyesOf(look).filter((p) => p.x > 0));
      const { at, size } = lidsOf(look)!;
      expect(at[0], id).toBeCloseTo((box.min.x + box.max.x) / 2, 2);
      expect(at[1], id).toBeCloseTo((box.min.y + box.max.y) / 2, 2);
      expect(size[0], id).toBeCloseTo(box.max.x - box.min.x, 2);
      expect(size[1], id).toBeCloseTo(box.max.y - box.min.y, 2);
    }
  });

  it("the dragonflies have none: they fly on, and never sleep", () => {
    for (const { who } of FLIERS) expect(lidsOf(lookOf(who)), who.id).toBeNull();
  });
});
