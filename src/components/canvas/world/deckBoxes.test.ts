import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { bounceHeightIn, jumpHeightIn } from "@/game/logic/locomotion";
import { RIVER, SPAWN } from "@/game/world/forest/sites";
import { bridgeDeckHeight, bridgeLocal } from "@/game/world/props";
import { WORLD_IDS, type BridgeSpec, type World } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { KEEPS_IN_HERE } from "../worlds/airfield/decks";
import { RAMP_RAIL } from "../worlds/canyon/furniture";
import { deckBoxes as harbourBoxes } from "../worlds/harbour/decks";
import { GANGPLANK_RAIL } from "../worlds/reef/landmarks";
import { DECK_HALF, HEADROOM, KEEPS_IN, bridgeBoxes, type DeckBox } from "./deckBoxes";

/** Decks that are the top of something solid, and not a bridge at all: the ship's, and the flat roofs of three houses. */
const SOLID_BELOW = /^(reef-ship-(deck|stern)|city-roof-\d)$/;
/** How high the thing one sees along the side of a deck is, where the wall is no higher than that. */
const LOW_RAILS: Record<string, number> = { "canyon-ramp": RAMP_RAIL, "reef-ship-gangplank": GANGPLANK_RAIL };

/** What stands in the running game at each deck of an island. */
function boxesOf(world: World, deck: BridgeSpec): DeckBox[] {
  if (world.id === "harbour") return harbourBoxes(deck);
  return bridgeBoxes(deck, world, { rail: world.id === "airfield" ? KEEPS_IN_HERE : LOW_RAILS[deck.id], closedEnd: deck.id === "pier" });
}

const decks = WORLD_IDS.flatMap((id) =>
  getWorld(id)
    .bridges.filter((deck) => !SOLID_BELOW.test(deck.id))
    .map((deck) => [deck.id, getWorld(id), deck] as const),
);

/** Whether a point of the deck's own space is inside a box. */
function inside(box: DeckBox, w: number, y: number, s: number): boolean {
  const [dy, ds] = [y - box.middle[1], s - box.middle[2]];
  const up = dy * Math.cos(box.pitch) + ds * Math.sin(box.pitch);
  const along = ds * Math.cos(box.pitch) - dy * Math.sin(box.pitch);
  return Math.abs(w - box.middle[0]) <= box.half[0] + 1e-9 && Math.abs(up) <= box.half[1] + 1e-9 && Math.abs(along) <= box.half[2] + 1e-9;
}

/** The tallest room that is left free in a column under a deck, from the ground up to the planks. */
function roomIn(boxes: DeckBox[], w: number, s: number, ground: number, planks: number): number {
  let [room, most] = [0, 0];
  for (let y = ground + 0.02; y < planks; y += 0.04) {
    room = boxes.some((box) => inside(box, w, y, s)) ? 0 : room + 0.04;
    most = Math.max(most, room);
  }
  return most;
}

/** Less than this is no room at all for anything of him. */
const SLIT = 0.25;

describe("under a deck", () => {
  it("looks at every island that has one", () => {
    expect(new Set(decks.map(([, world]) => world.id)).size).toBeGreaterThan(14);
    expect(decks.length).toBeGreaterThan(30);
  });

  it.each(decks)("there is no place to walk to where the planks of %s are lower than his ears", (_, world, deck) => {
    const boxes = boxesOf(world, deck);
    for (let s = -deck.length / 2 + 0.05; s < deck.length / 2; s += 0.1) {
      const planks = bridgeDeckHeight(deck, s) - 2 * DECK_HALF;
      for (let w = -deck.width / 2 + 0.05; w < deck.width / 2; w += 0.15) {
        const ground = world.terrainHeight(deck.x + deck.dirX * s + deck.dirZ * w, deck.z + deck.dirZ * s - deck.dirX * w);
        // Either he can stand there with his ears up, or there is not even a slit for them.
        const room = roomIn(boxes, w, s, ground, planks);
        expect(room < SLIT || room >= HEADROOM - 0.05, `${s.toFixed(1)} along, ${w.toFixed(1)} across: ${room.toFixed(2)} of air`).toBe(true);
      }
    }
  });

  it.each(decks.filter(([, world, deck]) => !world.swim && !deck.id.startsWith("city-roof-bridge")))("%s is closed all along both its sides", (_, world, deck) => {
    const boxes = boxesOf(world, deck);
    for (let s = -deck.length / 2 + 0.05; s < deck.length / 2; s += 0.1) {
      for (const side of [-1, 1]) {
        const w = side * (deck.width / 2 - 0.02);
        const ground = world.terrainHeight(deck.x + deck.dirX * s + deck.dirZ * w, deck.z + deck.dirZ * s - deck.dirX * w);
        expect(roomIn(boxes, w, s, ground, bridgeDeckHeight(deck, s) - 2 * DECK_HALF), `${s.toFixed(1)} along`).toBeLessThan(SLIT);
      }
    }
  });

  it("the racers of the city still go through under the bridges between its roofs, and whoever swims under the high end of the gangplank", () => {
    for (const [id, world, deck] of decks) {
      if (id.startsWith("city-roof-bridge")) expect(Math.min(...boxesOf(world, deck).map((box) => box.middle[1] - box.half[1]))).toBeGreaterThan(world.terrainHeight(deck.x, deck.z) + 3.5);
    }
    const [, reef, plank] = decks.find(([id]) => id === "reef-ship-gangplank")!;
    const s = plank.length / 2 - 0.5;
    const y = bridgeDeckHeight(plank, s) - 1.4;
    expect(boxesOf(reef, plank).some((box) => inside(box, 0, y, s))).toBe(false);
  });

  it("nothing that is put there comes up through the planks", () => {
    for (const [id, world, deck] of decks) {
      for (const box of boxesOf(world, deck)) {
        if (box.half[0] < deck.width / 2 - 0.01 || box.half[2] < 0.3) continue;
        for (const end of [-1, 0, 1]) {
          const s = Math.max(-deck.length / 2, Math.min(deck.length / 2, box.middle[2] + end * box.half[2]));
          for (let y = bridgeDeckHeight(deck, s) + 0.07; y < bridgeDeckHeight(deck, s) + 1; y += 0.1) expect(inside(box, 0, y, s), `${id} at ${s.toFixed(1)}`).toBe(false);
        }
      }
    }
  });
});

describe("the unseen walls along a railing", () => {
  it("are higher than he hops, and than anything springy near a bridge throws him", () => {
    for (const [id, world, deck] of decks) {
      if (LOW_RAILS[id]) continue;
      const height = world.id === "airfield" ? KEEPS_IN_HERE : KEEPS_IN;
      expect(height, id).toBeGreaterThan(jumpHeightIn(world) + 1);
      for (const bouncer of world.bouncers) {
        const { s, w } = bridgeLocal(deck, bouncer.x, bouncer.z);
        const along = Math.max(-deck.length / 2, Math.min(deck.length / 2, s));
        const away = Math.hypot(s - along, Math.max(0, Math.abs(w) - deck.width / 2 + 0.14)) - bouncer.capRadius;
        const top = bridgeDeckHeight(deck, along) + height - bouncer.y - bouncer.capHeight;
        const peak = bounceHeightIn(world, bouncer.bounceSpeed);
        if (peak < top) continue;
        // As far as he gets, running, before he has come down to the top of the wall again.
        const gravity = PLAYER.gravity * (world.gravity ?? 1);
        const air = bouncer.bounceSpeed / gravity + Math.sqrt((2 * (peak - top)) / gravity);
        expect(away, `${bouncer.id} and ${id}`).toBeGreaterThan(air * PLAYER.runSpeed);
      }
    }
  });

  it.each(decks.filter(([id, world]) => !LOW_RAILS[id] && world.id !== "harbour"))("run all along both sides of %s", (_, world, deck) => {
    const boxes = boxesOf(world, deck);
    for (let s = -deck.length / 2 + 0.05; s < deck.length / 2; s += 0.1) {
      for (const side of [-1, 1]) {
        const w = side * (deck.width / 2 - 0.14);
        for (const up of [0.2, 1, 1.7, 2.5, 3.3]) expect(boxes.some((box) => inside(box, w, bridgeDeckHeight(deck, s) + up, s)), `${s.toFixed(1)} along, ${up} up`).toBe(true);
      }
    }
  });

  it("leave a way through beside every boat that is tied up, and nowhere else along a jetty", async () => {
    const { JETTIES, LANDINGS } = await import("@/game/world/harbour/layout");
    JETTIES.forEach((jetty, i) => {
      const boat = bridgeLocal(jetty, LANDINGS[i].boat.x, LANDINGS[i].boat.z);
      const shut = (side: number, s: number) => harbourBoxes(jetty).some((box) => inside(box, side * (jetty.width / 2 - 0.12), bridgeDeckHeight(jetty, s) + 1, s));
      const side = Math.sign(boat.w);
      for (let s = -jetty.length / 2 + 3.6; s < jetty.length / 2; s += 0.2) {
        expect(shut(-side, s), `${jetty.id}, ${s.toFixed(1)} along`).toBe(true);
        const off = Math.abs(s - boat.s);
        if (off < 0.95 || off > 1.05) expect(shut(side, s), `${jetty.id}, ${s.toFixed(1)} along`).toBe(off > 1);
      }
    });
  });
});

describe("every island with a bridge", () => {
  it("has it made solid by the parts that are looked at here, and by no boxes of its own", () => {
    const worlds = join(__dirname, "../worlds");
    for (const id of WORLD_IDS) {
      if (!getWorld(id).bridges.length) continue;
      const files = readdirSync(join(worlds, id)).filter((file) => file.endsWith(".tsx"));
      const source = files.map((file) => readFileSync(join(worlds, id, file), "utf8")).join("\n");
      expect(source, id).toMatch(id === "harbour" ? /deckBoxes\(deck\)/ : id === "beach" ? /bridgeBoxes\(PIER, world, \{ closedEnd: true \}\)/ : /<ArchedBridge /);
      for (const [name, rail] of [["reef", "GANGPLANK_RAIL"], ["canyon", "RAMP_RAIL"], ["airfield", "KEEPS_IN_HERE"]]) if (id === name) expect(source).toContain(`rail={${rail}}`);
    }
  });
});

describe("the first minute", () => {
  it("leads whoever simply walks on from the very start up onto the rainbow bridge and to the star in its middle", () => {
    const forest = getWorld("forest");
    const [bridge] = forest.bridges;
    const star = forest.stars.find((each) => each.id === "star-bridge")!;
    // He keeps to the path to within a step to either side.
    for (const x of [SPAWN.x - 0.6, SPAWN.x, SPAWN.x + 0.6]) {
      let nearest = Infinity;
      for (let z = SPAWN.z; z > star.z; z -= 0.1) {
        const { s, w } = bridgeLocal(bridge, x, z);
        nearest = Math.min(nearest, Math.hypot(star.x - x, star.z - z));
        if (Math.abs(s) > bridge.length / 2) {
          // Until he is on it, the ground is dry.
          expect(forest.terrainHeight(x, z), `${x}, ${z.toFixed(1)}`).toBeGreaterThan(0.3);
          continue;
        }
        if (s > bridge.length / 2 - 0.4) expect(Math.abs(w), `${x} at the near end`).toBeLessThan(bridge.width / 2 - 0.14 - 0.1 - PLAYER.radius);
      }
      expect(nearest).toBeLessThan(PLAYER.collectRadius + 0.2);
    }
    expect(bridge.length / 2).toBeGreaterThan(RIVER.halfWidth);
  });
});
