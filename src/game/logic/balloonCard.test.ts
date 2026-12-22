import { describe, expect, it } from "vitest";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { balloonPlaces } from "./balloonCard";
import { collectStar, createProgress, isWorldOpen, starsToOpen, type Progress } from "./progression";

/** A child who has found every star of the first so many worlds. */
function finished(worlds: number): Progress {
  let progress = createProgress();
  for (const world of ALL_WORLDS.slice(0, worlds)) for (const star of world.stars) progress = collectStar(progress, star.id);
  return progress;
}

describe("the places on the balloon's card", () => {
  it("are all the worlds of the island, in the order they open in", () => {
    const places = balloonPlaces(createProgress(), "forest", false);
    expect(places.map((place) => place.id)).toEqual(ALL_WORLDS.map((world) => world.id));
    expect(places.map((place) => place.name)).toEqual(ALL_WORLDS.map((world) => world.name));
  });

  it("start with the world Milo is in and every other one still closed, each saying how many stars it wants", () => {
    const [first, ...others] = balloonPlaces(createProgress(), "forest", false);
    expect(first).toMatchObject({ id: "forest", state: "here", found: 0 });
    for (const place of others) {
      expect(place.state, place.id).toBe("closed");
      expect(place.need, place.id).toBe(getWorld(place.id).unlockStars);
    }
  });

  it("open one after another as stars are found, and count the stars found in each", () => {
    for (const worlds of [1, 2, 6, ALL_WORLDS.length]) {
      const progress = finished(worlds);
      for (const [index, place] of balloonPlaces(progress, "snow", false).entries()) {
        const world = getWorld(place.id);
        const open = isWorldOpen(progress, place.id);
        expect(place.state, `${worlds} ${place.id}`).toBe(place.id === "snow" ? "here" : open ? "open" : "closed");
        expect(place.need, `${worlds} ${place.id}`).toBe(starsToOpen(progress, place.id));
        expect(place.found, `${worlds} ${place.id}`).toBe(index < worlds ? world.stars.length : 0);
        expect(place.total, `${worlds} ${place.id}`).toBe(world.stars.length);
      }
    }
  });

  it("are all open when a grown-up has opened every world", () => {
    const places = balloonPlaces(createProgress(), "garden", true);
    expect(places.filter((place) => place.state === "here").map((place) => place.id)).toEqual(["garden"]);
    expect(places.filter((place) => place.state === "closed")).toEqual([]);
  });
});
