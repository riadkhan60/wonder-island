/** The seven animals of the World Garden as they look out of Stefan's card: the clue of a parcel that is for one of them. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CONTINENTS, type HedgeAnimal } from "@/game/world/airfield/continents";
import { apart } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { ANIMAL_HEADS, AnimalArt } from "./animalArt";

const ANIMALS = CONTINENTS.map(({ animal }) => animal);
const drawn = (animal: HedgeAnimal) => renderToStaticMarkup(createElement("svg", null, createElement(AnimalArt, { animal })));
const fills = (html: string) => new Set([...html.matchAll(/(?:fill|stroke)="(#[0-9a-f]{3,6})"/g)].map((m) => m[1]));

describe("the animals on Stefan's card", () => {
  it("are the seven that are clipped out of hedges in the World Garden, one for each continent", () => {
    expect(Object.keys(ANIMAL_HEADS).sort()).toEqual([...ANIMALS].sort());
    expect(new Set(ANIMALS).size).toBe(7);
  });

  it("have both their eyes, with a light in each, as every face of the game has", () => {
    for (const animal of ANIMALS) {
      const html = drawn(animal);
      expect([...html.matchAll(/data-eye=""/g)], animal).toHaveLength(2);
      expect([...html.matchAll(/data-light=""/g)], animal).toHaveLength(2);
    }
  });

  it("have the colours of the friends of their kind, and nothing of what a friend wears", () => {
    const { raccoon, llama, stork, giraffe, panda, kangaroo, penguin } = FRIENDS;
    const theirs: Record<HedgeAnimal, readonly string[]> = {
      raccoon: [raccoon.fur, raccoon.mask, raccoon.light],
      llama: [llama.wool, llama.face, llama.earInside],
      stork: [stork.body, stork.beak],
      giraffe: [giraffe.coat, giraffe.patch, giraffe.horn],
      panda: [panda.white, panda.black],
      kangaroo: [kangaroo.fur, kangaroo.belly, kangaroo.earInside],
      penguin: [penguin.body, penguin.belly, penguin.beak],
    };
    const worn = [raccoon.scarf, llama.blanket, llama.tassel, stork.cap, stork.bag, stork.strap, giraffe.flower, panda.apron, kangaroo.visor, penguin.hat].map((colour) => colour.toLowerCase());
    for (const animal of ANIMALS) {
      const has = fills(drawn(animal).toLowerCase());
      for (const colour of theirs[animal]) expect([...has], `${animal} ${colour}`).toContain(colour.toLowerCase());
      for (const colour of worn) expect([...has], `${animal} ${colour}`).not.toContain(colour);
    }
  });

  it("stand out from what is behind them, and no two of them have the same behind them", () => {
    const heads: Record<HedgeAnimal, string> = { raccoon: FRIENDS.raccoon.fur, llama: FRIENDS.llama.wool, stork: FRIENDS.stork.body, giraffe: FRIENDS.giraffe.coat, panda: FRIENDS.panda.white, kangaroo: FRIENDS.kangaroo.fur, penguin: FRIENDS.penguin.body };
    for (const animal of ANIMALS) expect(apart(heads[animal], ANIMAL_HEADS[animal].backdrop), animal).toBeGreaterThan(0.1);
    expect(new Set(ANIMALS.map((animal) => ANIMAL_HEADS[animal].backdrop)).size).toBe(7);
  });

  it("stay in their round frame: no point of any of them is drawn off the picture but at its foot", () => {
    const off: string[] = [];
    for (const animal of ANIMALS) {
      for (const [, d] of drawn(animal).matchAll(/ d="([^"]+)"/g)) {
        for (const [, x, y] of d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)) if (Number(x) < -1 || Number(x) > 49 || Number(y) < -1 || Number(y) > 49) off.push(`${animal}: ${x} ${y}`);
      }
    }
    expect(off).toEqual([]);
  });
});
