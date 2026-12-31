import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HEDGE_ANIMALS, SLAB_TOP } from "@/game/world/airfield/layout";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, type Face, facesOf, openEyes, paintedIn, reach, ready, seenFrom, triangles } from "@/test/models";
import { finish } from "../../lib/background";
import { at, merge } from "../../lib/geometry";
import { MILO } from "../../lib/palette";
import { simplifierReady } from "../../lib/simplify";
import { buildAnimal, buildFoot, CLIPPED, farAnimalSteps, HEDGE_FAR, hedgeSolids } from "./hedges";
import { HEDGE } from "./palette";

const ANIMALS = HEDGE_ANIMALS.map((spec) => spec.animal);
/** Each of them on its foot, in one piece. */
const hedges = Object.fromEntries(HEDGE_ANIMALS.map((spec) => [spec.animal, { spec, geometry: merge([buildAnimal(spec.animal), buildFoot(spec.animal)]) }]));

const colourOf = (geometry: THREE.BufferGeometry) => {
  const colours = geometry.attributes.color;
  return (face: number) => new THREE.Color(colours.getX(face * 3), colours.getY(face * 3), colours.getZ(face * 3));
};
const TONES = Object.entries(HEDGE) as [keyof typeof HEDGE, string][];
/** Every colour between two of the tones, however bright or dark it is: as directions in red, green and blue. */
const BETWEEN = TONES.flatMap(([, a], i) =>
  TONES.slice(i).flatMap(([, b]) => Array.from({ length: 11 }, (_, k) => new THREE.Vector3(...new THREE.Color(a).lerp(new THREE.Color(b), k / 10).toArray()).normalize())),
);
/** How far across a shape is at a height: the greater of its two widths where it is cut through there. */
function acrossAt(faces: readonly Face[], y: number): number {
  const box = new THREE.Box2();
  for (const { corners: at } of faces) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [at[k], at[(k + 1) % 3]];
      if (a.y > y === b.y > y) continue;
      const t = (y - a.y) / (b.y - a.y);
      box.expandByPoint(new THREE.Vector2(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
    }
  }
  return box.isEmpty() ? 0 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
}
/** What each face of a hedge is planted with: the tone it is nearest to. */
function planted(animal: string, geometry = hedges[animal].geometry): { face: Face; tone: string }[] {
  const colour = colourOf(geometry);
  return facesOf(geometry).map((face, i) => {
    const mine = colour(i);
    const [tone] = TONES.reduce((best, each) => (apart(mine, each[1]) < apart(mine, best[1]) ? each : best));
    return { face, tone };
  });
}
/** How much of its skin a hedge has in each tone, above the round foot it stands in. */
function shares(animal: string, geometry = hedges[animal].geometry): Record<string, number> {
  const { spec } = hedges[animal];
  const area = (face: Face) => new THREE.Triangle(...face.corners).getArea();
  const above = planted(animal, geometry).filter(({ face }) => face.middle.y > spec.height * 0.16);
  const all = above.reduce((sum, { face }) => sum + area(face), 0);
  const out: Record<string, number> = {};
  for (const { face, tone } of above) out[tone] = (out[tone] ?? 0) + area(face) / all;
  return out;
}

/** The friend that an animal has the shape of, planted alike, but not grown yet. */
function friendOf(animal: (typeof ANIMALS)[number]): THREE.BufferGeometry {
  const { build, tones } = CLIPPED[animal];
  const model = build(Object.fromEntries(Object.entries(tones).map(([name, tone]) => [name, HEDGE[tone ?? "red"]])));
  return merge([model.body, model.eyes.clone().translate(...model.rig.eyes)]);
}

describe("the animals clipped out of hedges", () => {
  it.each(ANIMALS)("stands the %s firmly on the lawn, as tall and as wide as Milo finds it", (animal) => {
    const { spec, geometry } = hedges[animal];
    ready(geometry);
    const points = corners(geometry);
    const { min, max } = bounds(points);
    expect(min.y).toBeGreaterThan(-0.06);
    expect(min.y).toBeLessThanOrEqual(0.001);
    expect(max.y).toBeGreaterThan(spec.height * 0.97);
    expect(max.y).toBeLessThan(spec.height * 1.02);
    expect(reach(points)).toBeLessThan(spec.radius + 0.02);
    // It fills its place: nobody bumps into thin air beside it.
    const round = points.filter((p) => p.y < 0.35);
    for (let a = 0; a < 12; a++) {
      const way = new THREE.Vector3(Math.sin((a * Math.PI) / 6), 0, Math.cos((a * Math.PI) / 6));
      expect(Math.max(...round.map((p) => p.dot(way))), `${a}`).toBeGreaterThan(spec.radius * 0.9);
    }
  });

  it.each(ANIMALS)("has the %s look south, at whoever comes from the airfield, with two bright eyes", (animal) => {
    const { spec, geometry } = hedges[animal];
    const eyes = paintedIn(geometry, MILO.eye);
    expect(eyes.length).toBeGreaterThan(100);
    const [left, right] = [eyes.filter((p) => p.x > 0), eyes.filter((p) => p.x < 0)];
    expect(left.length).toBe(right.length);
    for (const p of eyes) {
      expect(p.z).toBeGreaterThan(0);
      expect(p.y).toBeGreaterThan(spec.height * 0.45);
    }
  });

  it.each(ANIMALS)("has no leaves hang over the eyes of the %s: they are as wide open as those of the friend it has the shape of", (animal) => {
    expect(openEyes(buildAnimal(animal))[0]).toBeGreaterThan(openEyes(friendOf(animal))[0] * 0.95);
  });

  it.each(ANIMALS)("has no single leaf of the coat of the %s show through a patch that lies on it, as on its tummy", (animal) => {
    const geometry = buildAnimal(animal);
    const { min, max } = bounds(corners(geometry));
    const seen = seenFrom(facesOf(geometry));
    const greens: string[] = [HEDGE.deep, HEDGE.leaf, HEDGE.young, HEDGE.white];
    const leaf = (face: Face | null) => face !== null && !face.is("#ffffff") && greens.includes(TONES.reduce((best, each) => (apart(face.colour, each[1]) < apart(face.colour, best[1]) ? each : best))[1]);
    // What is seen of it from the front, spot by spot.
    const STEP = 0.015;
    const [wide, high] = [Math.ceil((max.x - min.x) / STEP), Math.ceil((max.y - min.y) / STEP)];
    const spots = Array.from({ length: wide * high }, (_, k) => seen(min.x + ((k % wide) + 0.5) * STEP, min.y + (Math.floor(k / wide) + 0.5) * STEP));
    // Every patch of leaves that is no bigger than a single one, with leaves all round it that are of one other colour. (Where two patches
    // of the coat almost meet, a little of the coat between them is as it should be.)
    const specks: string[] = [];
    const done = new Set<number>();
    for (let first = 0; first < spots.length; first++) {
      if (done.has(first)) continue;
      const [patch, round] = [[first], [] as (Face | null)[]];
      done.add(first);
      for (const k of patch) {
        for (const to of [k % wide > 0 ? k - 1 : -1, k % wide < wide - 1 ? k + 1 : -1, k - wide, k + wide]) {
          const [here, there] = [spots[k], spots[to] ?? null];
          if (here === there || (here && there && apart(here.colour, there.colour) < 0.1)) {
            if (to >= 0 && to < spots.length && !done.has(to)) {
              done.add(to);
              patch.push(to);
            }
          } else round.push(there);
        }
      }
      if (patch.length * STEP ** 2 < 0.006 && [spots[first], ...round].every(leaf) && round.every((face) => apart(face!.colour, round[0]!.colour) < 0.1)) specks.push(`${(min.x + ((first % wide) + 0.5) * STEP).toFixed(2)}, ${(min.y + (Math.floor(first / wide) + 0.5) * STEP).toFixed(2)}: ${patch.length}`);
    }
    expect(specks.join("; ")).toBe("");
  });

  it.each(ANIMALS)("plants the %s in leaves and blossoms, no two leaves quite the same green", (animal) => {
    const colour = colourOf(hedges[animal].geometry);
    const eyes = new Set([MILO.eye, "#ffffff"].map((hex) => new THREE.Color(hex).getHexString()));
    const seen = new Set<string>();
    const strange: string[] = [];
    facesOf(hedges[animal].geometry).forEach((_, i) => {
      const mine = colour(i);
      if (eyes.has(mine.getHexString())) return;
      seen.add(mine.getHexString());
      const way = new THREE.Vector3(...mine.toArray()).normalize();
      if (!BETWEEN.some((tone) => tone.dot(way) > 0.997)) strange.push(mine.getHexString());
    });
    expect(strange).toEqual([]);
    expect(seen.size).toBeGreaterThan(60);
    // Most of it is green, or white blossoms in the green.
    const share = shares(animal);
    expect((share.deep ?? 0) + (share.leaf ?? 0) + (share.young ?? 0) + (share.white ?? 0)).toBeGreaterThan(0.85);
  });

  it("shows on each the marking that everybody knows it by, in two tones that are plainly not the same", () => {
    expect(Math.abs(lightness(HEDGE.deep) - lightness(HEDGE.white))).toBeGreaterThan(0.3);
    for (const [a, b] of [["deep", "young"], ["deep", "white"], ["leaf", "white"], ["leaf", "deep"]] as const) expect(apart(HEDGE[a], HEDGE[b]), `${a} ${b}`).toBeGreaterThan(0.12);
    const share = Object.fromEntries(ANIMALS.map((animal) => [animal, shares(animal)]));
    // A panda and a stork are white and dark, a penguin has a white front, and a giraffe is pale with patches.
    expect(share.panda.white).toBeGreaterThan(0.3);
    expect(share.panda.deep).toBeGreaterThan(0.25);
    expect(share.stork.white).toBeGreaterThan(0.5);
    expect(share.stork.red).toBeGreaterThan(0.05);
    expect(share.penguin.deep).toBeGreaterThan(0.35);
    expect(share.giraffe.young).toBeGreaterThan(0.4);
    expect(share.giraffe.deep).toBeGreaterThan(0.1);
    const parts = (animal: string, tone: string) => planted(animal).filter((each) => each.tone === tone).map(({ face }) => face.middle);
    const mean = (points: readonly THREE.Vector3[], axis: "x" | "y" | "z") => points.reduce((sum, p) => sum + p[axis], 0) / points.length;
    // The penguin's white is in front and its beak and feet are orange.
    expect(mean(parts("penguin", "white"), "z")).toBeGreaterThan(mean(parts("penguin", "deep"), "z") + 0.2);
    expect(parts("penguin", "orange").length).toBeGreaterThan(20);
    // The raccoon's tail goes dark and light by turns: more than one dark ring behind it.
    const { spec } = hedges.raccoon;
    const tail = planted("raccoon").filter(({ face }) => face.middle.z < -spec.radius * 0.35 && face.middle.y > spec.height * 0.16);
    expect(tail.filter(({ tone }) => tone === "deep").length).toBeGreaterThan(20);
    expect(tail.filter(({ tone }) => tone === "leaf" || tone === "young").length).toBeGreaterThan(20);
    // The kangaroo's belly and its pouch are lighter than its back.
    expect(mean(parts("kangaroo", "young"), "z")).toBeGreaterThan(mean(parts("kangaroo", "leaf"), "z") + 0.15);
  });

  it.each(ANIMALS)("gives the %s an arm, a wing or a leg on either side", (animal) => {
    const { spec, geometry } = hedges[animal];
    // The raccoon's tail stands up behind it on one side.
    const faces = facesOf(geometry).filter((face) => face.middle.y > spec.height * 0.16 && (animal !== "raccoon" || face.middle.z > -spec.radius * 0.1));
    const share = (side: number) => faces.filter((face) => face.middle.x * side > 0.12).length;
    expect(share(1) / share(-1)).toBeGreaterThan(0.85);
    expect(share(1) / share(-1)).toBeLessThan(1.18);
  });

  it.each(ANIMALS)("grows the %s in one piece: nothing of it hangs in the air", (animal) => {
    const { spec, geometry } = hedges[animal];
    const faces = facesOf(geometry);
    const thin = Array.from({ length: 120 }, (_, k) => 0.05 + (k / 120) * (spec.height * 0.86 - 0.05)).filter((y) => acrossAt(faces, y) < 0.24);
    expect(thin).toEqual([]);
  });

  /** What the friends of the game with these shapes have put on. */
  const WEARS: Record<string, string[]> = {
    raccoon: ["scarf", "scarfDark"],
    llama: ["blanket", "blanketStripe", "blanketStripeTwo", "tassel"],
    stork: ["bag", "badge", "cap", "capBand", "flap", "letter", "seal", "strap", "visor"],
    giraffe: ["flower", "flowerHeart"],
    panda: ["apron", "book", "lead", "page", "pencil", "pocket"],
    kangaroo: ["visor", "visorDark"],
    penguin: ["hat", "hatTrim"],
  };

  it.each(ANIMALS)("clips the %s itself, and nothing that the friend it is like wears", (animal) => {
    const { build, tones } = CLIPPED[animal];
    expect(Object.keys(tones).filter((part) => tones[part] === null).sort()).toEqual([...WEARS[animal]].sort());
    // Built with what the friend wears in a colour that nothing else has: some of the friend is that, and none of the hedge.
    const friend = build(Object.fromEntries(Object.keys(tones).map((part) => [part, tones[part] === null ? "#ff00ff" : "#00ff00"])));
    const clothes = paintedIn(friend.body, "#ff00ff").length / 3;
    expect(clothes).toBeGreaterThan(0);
    const all = triangles(friend.body) + triangles(friend.arm) * 2 + triangles(friend.eyes);
    expect(triangles(hedges[animal].geometry)).toBeLessThan(all + 90);
    for (const { tone, face } of planted(animal)) if (tone === "pink") expect(face.middle.y).toBeGreaterThan(hedges[animal].spec.height * 0.4);
  });

  it("looks the way it is said to, and stops Milo at its foot and nowhere else", () => {
    const all = merge(HEDGE_ANIMALS.map(({ animal, x, y, z, yaw }) => at(hedges[animal].geometry.clone(), { p: [x, y, z], r: [0, yaw, 0] })));
    const eyes = paintedIn(all, MILO.eye);
    const drums = hedgeSolids();
    expect(drums).toHaveLength(HEDGE_ANIMALS.length);
    HEDGE_ANIMALS.forEach((spec, i) => {
      const near = eyes.filter((p) => Math.hypot(p.x - spec.x, p.z - spec.z) < spec.radius);
      expect(near.length, spec.animal).toBeGreaterThan(100);
      // It looks the way it is said to: its eyes are on that side of it.
      const front = near.reduce((sum, p) => sum + (p.x - spec.x) * Math.sin(spec.yaw) + (p.z - spec.z) * Math.cos(spec.yaw), 0) / near.length;
      expect(front, spec.animal).toBeGreaterThan(0.05);
      const { x, y, z, half, radius } = drums[i];
      expect([x, z, radius]).toEqual([spec.x, spec.z, spec.radius]);
      expect(y - half).toBeLessThan(spec.y);
      expect(y + half).toBeCloseTo(spec.y + spec.height, 6);
    });
    const { min, max } = bounds(corners(all));
    expect(min.y).toBeGreaterThan(SLAB_TOP - 0.06);
    expect(min.y).toBeLessThan(SLAB_TOP + 0.002);
    expect(max.y).toBeLessThan(SLAB_TOP + 3.8);
  });

  it("is cheap enough for all seven to be in one picture", () => {
    const all = Object.values(hedges).reduce((sum, { geometry }) => sum + triangles(geometry), 0);
    expect(all).toBeLessThan(26_000);
  });
});

describe("an animal of the garden for further off", () => {
  const near = Object.fromEntries(ANIMALS.map((animal) => [animal, buildAnimal(animal)]));
  const far: Record<string, THREE.BufferGeometry> = {};
  beforeAll(async () => {
    expect(await simplifierReady()).toBe(true);
    for (const animal of ANIMALS) far[animal] = finish(farAnimalSteps(animal));
  });

  it("has less than half as many triangles, and all seven together less than a third", () => {
    for (const animal of ANIMALS) expect(triangles(far[animal]), animal).toBeLessThan(triangles(near[animal]) / 2);
    const all = (of: Record<string, THREE.BufferGeometry>) => Object.values(of).reduce((sum, geometry) => sum + triangles(geometry), 0);
    expect(all(far)).toBeLessThan(all(near) / 3);
  });

  it.each(ANIMALS)("is the %s in the same place, and nowhere further out than it may be", (animal) => {
    ready(far[animal]);
    const places = corners(near[animal]);
    // Its corners are some of those that the hedge has from close by, but for a leaf that stands a little further out of line.
    const strange = corners(far[animal]).filter(({ x, y, z }) => !places.some((p) => Math.abs(p.x - x) < 0.017 && Math.abs(p.y - y) < 0.017 && Math.abs(p.z - z) < 0.017));
    expect(strange).toEqual([]);
    // Those that are gone lie close to what is left.
    const skin = facesOf(far[animal]).map((face) => new THREE.Triangle(...face.corners));
    const nearest = new THREE.Vector3();
    const out = places.filter((_, i) => i % 61 === 0).map((p) => Math.min(...skin.map((face) => face.closestPointToPoint(p, nearest).distanceTo(p))));
    expect(Math.max(...out)).toBeLessThan(HEDGE_FAR * 2 + 0.02);
  });

  it.each(ANIMALS)("is planted like the %s that Milo sees from close by, eyes and all", (animal) => {
    const [is, was] = [shares(animal, far[animal]), shares(animal, near[animal])];
    for (const [tone] of TONES) expect(Math.abs((is[tone] ?? 0) - (was[tone] ?? 0)), tone).toBeLessThan(0.1);
    // And its eyes are as big and as round, or it would look at him in another way from there.
    const dark = (geometry: THREE.BufferGeometry) => {
      const faces = facesOf(geometry).filter((face) => face.is(MILO.eye));
      return faces.reduce((sum, { corners: at }) => sum + new THREE.Triangle(...at).getArea(), 0);
    };
    expect(dark(far[animal]) / dark(near[animal])).toBeGreaterThan(0.85);
    expect(dark(far[animal]) / dark(near[animal])).toBeLessThan(1.05);
  });

  it("is made a short step at a time", () => {
    const work = farAnimalSteps("giraffe");
    let steps = 0;
    while (!work.next().done) steps++;
    expect(steps).toBeGreaterThanOrEqual(5);
  });
});
