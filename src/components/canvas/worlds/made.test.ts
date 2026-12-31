import { readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { ALL_WORLDS } from "@/game/world/worlds";
import { madeAt, merge } from "../lib/geometry";
import { SURFACES, type Surface } from "../lib/surfaces";
import { RULES } from "../upgrades/strokeRules";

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
