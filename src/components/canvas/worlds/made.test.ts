import { readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { BOOK_STACKS } from "@/game/world/castle/layout";
import { SLIDE } from "@/game/world/funfair/rides";
import { ALL_WORLDS } from "@/game/world/worlds";
import { madeAt, merge } from "../lib/geometry";
import { SURFACES, type Surface } from "../lib/surfaces";
import { RULES } from "../upgrades/strokeRules";
import { CABIN } from "./funfair/turning";

type Builder = (...given: readonly unknown[]) => unknown;
const builders: { name: string; build: Builder }[] = [];
const FOLDER = "src/components/canvas/worlds";

beforeAll(async () => {
  for (const { id } of ALL_WORLDS) {
    for (const file of readdirSync(`${FOLDER}/${id}`).filter((name) => /^[a-zA-Z]+\.ts$/.test(name))) {
      const all = (await import(`./${id}/${file.slice(0, -3)}.ts`)) as Record<string, unknown>;
      for (const [name, build] of Object.entries(all)) if (name.startsWith("build") && typeof build === "function") builders.push({ name: `${id} ${name}`, build: build as Builder });
    }
  }
});

const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** How large a share of what is seen of a model is said to be made of each thing. */
function shares(model: THREE.BufferGeometry): Partial<Record<Surface | "nothing", number>> {
  const { position } = model.attributes;
  const corner = (i: number) => (model.index ? model.index.getX(i) : i);
  const long = Math.min(model.drawRange.count, model.index ? model.index.count : position.count);
  const areas: Partial<Record<string, number>> = {};
  let all = 0;
  for (let i = 0; i < long; i += 3) {
    a.fromBufferAttribute(position, corner(i));
    b.fromBufferAttribute(position, corner(i + 1)).sub(a);
    c.fromBufferAttribute(position, corner(i + 2)).sub(a);
    const area = b.cross(c).length() / 2;
    const surface = SURFACES[madeAt(model, corner(i))];
    areas[surface] = (areas[surface] ?? 0) + area;
    all += area;
  }
  for (const surface of Object.keys(areas)) areas[surface]! /= all;
  return areas;
}

/** How stout each piece of a model is that is made of this: 0 for a sheet, whichever way it hangs, and 1 for a ball. A piece is what holds together at its corners. */
function stoutness(model: THREE.BufferGeometry, surface: Surface): number[] {
  const { position } = model.attributes;
  const corner = (i: number) => (model.index ? model.index.getX(i) : i);
  const long = model.index ? model.index.count : position.count;
  const spot = (i: number) => [0, 1, 2].map((k) => Math.round(position.getComponent(corner(i), k) * 1e4)).join();
  const held = new Map<string, string>();
  const end = (at: string): string => {
    let last = at;
    while (held.get(last) !== last) last = held.get(last)!;
    held.set(at, last);
    return last;
  };
  const triangles: number[] = [];
  for (let i = 0; i < long; i += 3) {
    if (SURFACES[madeAt(model, corner(i))] !== surface) continue;
    triangles.push(i);
    const spots = [spot(i), spot(i + 1), spot(i + 2)];
    for (const each of spots) if (!held.has(each)) held.set(each, each);
    for (const each of spots) held.set(end(each), end(spots[0]));
  }
  const pieces = new Map<string, number[]>();
  for (const i of triangles) {
    const piece = end(spot(i));
    if (!pieces.has(piece)) pieces.set(piece, []);
    pieces.get(piece)!.push(i);
  }
  return [...pieces.values()].map((piece) => {
    const middle = new THREE.Vector3();
    for (const i of piece) for (const k of [0, 1, 2]) middle.add(a.fromBufferAttribute(position, corner(i + k)).divideScalar(3 * piece.length));
    let [space, skin] = [0, 0];
    for (const i of piece) {
      for (const [k, each] of [a, b, c].entries()) each.fromBufferAttribute(position, corner(i + k)).sub(middle);
      space += a.dot(new THREE.Vector3().crossVectors(b, c)) / 6;
      skin += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return Math.abs(space) / skin ** 1.5 / 0.094;
  });
}

/** Every model with a name like this, built with each of these words where it needs one. */
function modelsCalled(name: RegExp, words: readonly string[] = [""]): { name: string; of: Partial<Record<Surface | "nothing", number>> }[] {
  return builders
    .filter((each) => name.test(each.name))
    .flatMap(({ name: called, build }) =>
      (build.length ? words : [""]).flatMap((word) => {
        let model: unknown;
        try {
          model = build(word);
        } catch {
          // Not a word this island knows.
          return [];
        }
        // Some are handed over in parts, with what shines apart.
        const parts = (model as { solid?: THREE.BufferGeometry[] } | null)?.solid;
        const whole = parts?.length ? merge(parts) : model;
        // A model that was given a word it could not use has corners that are nowhere.
        const sound = whole instanceof THREE.BufferGeometry && whole.attributes.position.count > 0 && (whole.attributes.position.array as Float32Array).every(Number.isFinite);
        return sound ? [{ name: `${called} ${word}`.trim(), of: shares(whole as THREE.BufferGeometry) }] : [];
      }),
    );
}

/** What one of the islands' models is made of, built with whatever it asks for. */
const madeWith = (name: string, ...given: readonly unknown[]) => shares(builders.find((each) => each.name === name)!.build(...given) as THREE.BufferGeometry);

const sum = (of: Partial<Record<Surface | "nothing", number>>, ...surfaces: Surface[]) => surfaces.reduce((all, surface) => all + (of[surface] ?? 0), 0);

describe("what the islands say their models are made of", () => {
  it("is rock for every rock, boulder, pebble, crag and cliff, under its moss, its snow or its sand", () => {
    const rocks = modelsCalled(/ build(Rock|Pebble|Boulder|Crag|CliffFace|FallsRock|RestingStones|Mesa|RockArch|TableStone|ClimbingRock|Cairn)$/);
    expect(rocks.length).toBeGreaterThan(30);
    for (const { name, of } of rocks) {
      expect(sum(of, "rock", "moss", "snow", "sand"), name).toBeGreaterThan(0.85);
      expect(of.rock, name).toBeGreaterThan(0.45);
    }
    // The stones round the castle's pool are as they were found: nobody has laid them in rows.
    const [pool] = modelsCalled(/^castle buildPool$/);
    expect(pool.of.rock).toBeGreaterThan(0.2);
    expect(pool.of.stone).toBeUndefined();
  });

  it("is bark and leaves for every tree", () => {
    const words = ["oak", "poplar", "apple", "lime", "blossom", "round", "tall", "pine", "palm", "cycad", "canopy", "banana", "acacia", "baobab", "birch"];
    const trees = modelsCalled(/ build(\w*Tree|\w*Palm|Pine|TallPine|Fir|Spruce|Birch)$/, words).filter(({ name }) => !/TreeShadow|NestTree/.test(name));
    expect(trees.length).toBeGreaterThan(32);
    for (const { name, of } of trees) {
      // A baobab is nearly all trunk.
      expect(sum(of, "crown", "needle", "leaf", "snow"), name).toBeGreaterThan(name.endsWith("baobab") ? 0.3 : 0.6);
      // The trunk of a banana plant is made of leaves.
      if (!name.endsWith("banana")) expect(of.bark, name).toBeGreaterThan(0.03);
      expect(sum(of, "wood", "painted"), name).toBeLessThan(0.03);
    }
    // And for the gum tree that grows out of a house in Cogwheel City.
    const [home] = modelsCalled(/^city buildHome$/);
    expect(home.of.bark).toBeGreaterThan(0.03);
    expect(sum(home.of, "crown")).toBeGreaterThan(0.2);
  });

  it("is boards under paint and a roof of tiles for the house that hangs upside down", () => {
    const [house] = modelsCalled(/^funfair build\w*House$/).filter(({ of }) => (of.wood ?? 0) > 0.02);
    expect(house.of.painted).toBeGreaterThan(0.2);
    expect(house.of.tiles).toBeGreaterThan(0.1);
  });

  it("is tiles on the roofs of the canyon's houses, and not on whatever else is painted in the colour of one", () => {
    const [house] = modelsCalled(/^canyon buildHouse$/, ["north"]);
    expect(house.of.tiles).toBeGreaterThan(0.15);
    // Its door and its shutters.
    expect(house.of.painted).toBeGreaterThan(0.015);
    const [mailbox] = modelsCalled(/^canyon buildMailbox$/, ["#d93a45"]);
    expect(mailbox.of.tiles).toBeUndefined();
    expect(mailbox.of.painted).toBeGreaterThan(0.4);
    const [post] = modelsCalled(/^canyon buildPostOffice$/);
    expect(post.of.tiles).toBeUndefined();
    expect(post.of.cloth).toBeGreaterThan(0.01);
    const bouncer = builders.find(({ name }) => name === "canyon buildTyreBouncer")!.build({ capRadius: 1.3, capHeight: 0.7 });
    expect(shares(bouncer as THREE.BufferGeometry).nothing).toBeCloseTo(1, 9);
  });

  it("is nothing that is built for whoever has fur or feathers, though they may ride on a carousel", () => {
    const animals = modelsCalled(/ build(Gull|Goose|Pony|Lamb|Marmot|Whale|Fish|HalfBird)$/);
    expect(animals.length).toBeGreaterThan(3);
    for (const { name, of } of animals) expect(sum(of, ...(Object.keys(RULES) as Surface[])), name).toBe(0);
  });

  it("is leaves for every bush", () => {
    const bushes = modelsCalled(/ build(Bush|Hedge)$/);
    expect(bushes.length).toBeGreaterThan(10);
    for (const { name, of } of bushes) expect(sum(of, "crown", "leaf"), name).toBeGreaterThan(0.75);
  });

  it("is stone for the walls of the castle, though its pieces are joined in a way of their own", () => {
    const walls = modelsCalled(/^castle build(Castle|Gatehouse|Curtain|Walls?|Tower|Keep|Bailey|CastleFront|Stronghold)$/);
    expect(walls.length).toBeGreaterThan(0);
    for (const { name, of } of walls) expect(sum(of, "stone"), name).toBeGreaterThan(0.4);
  });
});

describe("a spot on the egg house", () => {
  it("is no petal, though it is as pink as a lily", () => {
    expect(madeWith("valley buildEggHouse").petal).toBeUndefined();
  });
});

describe("what is made of cloth, which lets the sun through", () => {
  it("hangs or is stretched: a sail, a flag, a banner, an awning, a ribbon", () => {
    for (const [name, least] of [["beach buildSailboat", 0.1], ["meadow buildWindmillSails", 0.1], ["moon buildFlag", 0.1], ["reef buildShip", 0.02], ["castle buildGateRibbon", 0.99], ["castle buildGatehouse", 0.01], ["castle buildHall", 0.005], ["castle buildLibrary", 0.002]] as const)
      expect(madeWith(name).cloth, name).toBeGreaterThan(least);
    expect(madeWith("castle buildPennant", "#7d4687").cloth).toBeGreaterThan(0.1);
    // The little flags on either side of an arch of the riding course.
    expect(madeWith("castle buildArch", { word: "trot" }).cloth).toBeGreaterThan(0.02);
  });

  it("is over one's head at the fair, in the roofs: what is under a railing is boards, whatever it is lined with", () => {
    const [cabin, tower] = ["funfair buildCabin", "funfair buildHelter"].map((name) => (builders.find((each) => each.name === name)!.build() as { solid: THREE.BufferGeometry[] }).solid);
    for (const [parts, least] of [[cabin, CABIN.eaves - 0.1], [tower, SLIDE.deck + 0.8]] as const) {
      const heights = parts.flatMap((part) => Array.from({ length: part.attributes.position.count }, (_, i) => i).filter((i) => SURFACES[madeAt(part, i)] === "cloth").map((i) => part.attributes.position.getY(i)));
      expect(heights.length).toBeGreaterThan(30);
      expect(Math.min(...heights)).toBeGreaterThan(least);
    }
  });

  it("is not stuffed with anything, nor bound or sewn round it: that is a cover, and as dark on its shady side as wood", () => {
    const solid = [
      ["airfield buildNestTree", 0.001],
      ["castle buildArmour", 0.005],
      ["meadow buildScarecrow", 0.2],
      ["meadow buildWindmill", 0.002, 1.6],
      ["railway buildMailbags", 0.5, { capRadius: 1.3, capHeight: 0.7 }],
      ["town buildSack", 0.5],
      ["castle buildBookStack", 0.5, BOOK_STACKS[4]],
    ] as const;
    for (const [name, least, given] of solid) {
      const of = madeWith(name, given);
      expect(of.cover, name).toBeGreaterThan(least);
      expect(of.cloth, name).toBeUndefined();
    }
    // Milo's home is a book set up on its edges, with a ribbon that hangs out of it.
    const home = madeWith("castle buildHome");
    expect(home.cover).toBeGreaterThan(0.1);
    expect(home.cloth).toBeLessThan(0.02);
  });

  it("is a sheet on every island, or hollow as a tent is, and never a lump", () => {
    const hollow = /^(airfield build(Parachute|Tents?)|funfair build(Cloth|HoopTent|MiloTent|CarouselTop|Helter|Cabin))$/;
    const seen: string[] = [];
    for (const { name, build } of builders) {
      if (build.length) continue;
      const model = build();
      for (const part of [(model as { solid?: unknown } | null)?.solid ?? model].flat()) {
        if (!(part instanceof THREE.BufferGeometry)) continue;
        const all = stoutness(part, "cloth");
        if (all.length) seen.push(name);
        if (!hollow.test(name)) expect(Math.max(0, ...all), name).toBeLessThan(0.3);
      }
    }
    expect(new Set(seen).size).toBeGreaterThan(14);
  });
});
