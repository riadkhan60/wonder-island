import { beforeAll, describe, expect, it } from "vitest";
import type * as THREE from "three";
import { ALL_WORLDS } from "@/game/world/worlds";
import { getFriendModel, getLittleOneGeometry } from "./friendParts";
import { getMiloParts } from "./miloParts";

const marked = (shapes: Record<string, THREE.BufferGeometry>) => Object.keys(shapes).filter((name) => shapes[name].attributes.made);

describe("what an animal is made of", () => {
  // As in the game, where every island's colours are known before anybody is drawn.
  beforeAll(() => Promise.all(ALL_WORLDS.map(({ id }) => import(`../worlds/${id}/palette.ts`))));

  it("is never read off its colours: no friend is wood because of brown fur", () => {
    const kinds = [...new Set(ALL_WORLDS.flatMap((world) => world.npcs.map((npc) => npc.species)))];
    expect(kinds.length).toBeGreaterThan(90);
    const found = kinds.flatMap((species) => {
      const { body, eyes, arm } = getFriendModel(species);
      return marked({ body, eyes, arm }).map((part) => `${species}: ${part}`);
    });
    expect(found).toEqual([]);
  });

  it("nor those of a little one or of Milo", () => {
    const kinds = [...new Set(ALL_WORLDS.map((world) => world.mission.kind))];
    expect(kinds.length).toBeGreaterThan(15);
    expect(kinds.filter((kind) => getLittleOneGeometry(kind).attributes.made)).toEqual([]);
    expect(marked({ ...getMiloParts() })).toEqual([]);
  });
});
