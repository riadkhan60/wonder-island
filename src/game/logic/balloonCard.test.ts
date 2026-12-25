import { describe, expect, it } from "vitest";
import { EVERYBODY, GUEST_WORLDS } from "@/game/chapter/cast";
import { mayGo } from "@/game/chapter/chapter";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { invitedProgress } from "@/test/invited";
import { balloonPlaces, rescuePlace } from "./balloonCard";
import { bringHome, collectStar, createProgress, homeSoFar, isWorldOpen, starsToOpen, type Progress } from "./progression";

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

  it("are all ways out of the party: the airfield too, even for a child who has not found the stars for it", () => {
    const places = balloonPlaces(GUEST_WORLDS.reduce(bringHome, invitedProgress()), "party", false);
    expect(places.filter((place) => place.state === "here")).toEqual([]);
    expect(places.filter((place) => place.state === "open").map((place) => place.id)).toEqual(["forest", "airfield"]);
  });
});

describe("the place of the last chapter on it", () => {
  const invited = invitedProgress();
  const half = GUEST_WORLDS.slice(0, 9).reduce(bringHome, invited);
  const home = GUEST_WORLDS.reduce(bringHome, invited);

  it("is closed until Suki's gliders are home, whatever else is done", () => {
    expect(rescuePlace(createProgress(), "forest", false)).toMatchObject({ id: "sea", name: "Big Rescue", state: "closed", found: 0, total: EVERYBODY.length });
    expect(rescuePlace(finished(ALL_WORLDS.length), "airfield", false).state).toBe("closed");
    expect(rescuePlace(invited, "forest", false).state).toBe("open");
    // Or a grown-up has opened everything.
    expect(rescuePlace(createProgress(), "forest", true).state).toBe("open");
  });

  it("is open whenever he may go there, and only then", () => {
    // A grown-up had opened everything, everybody was fetched, and the switch is off again: Suki's gliders are still out.
    const ahead = GUEST_WORLDS.reduce(bringHome, createProgress());
    expect(rescuePlace(ahead, "forest", false)).toMatchObject({ id: "party", name: "Big Party", state: "open" });
    for (const progress of [createProgress(), GUEST_WORLDS.slice(0, 9).reduce(bringHome, createProgress()), ahead, invited, half, home]) {
      for (const here of ["forest", "airfield"] as const) {
        for (const everythingOpen of [false, true]) {
          const { id, state } = rescuePlace(progress, here, everythingOpen);
          expect(state === "open", `${homeSoFar(progress)} from ${here}, ${everythingOpen}`).toBe(mayGo(id, here, progress, everythingOpen));
        }
      }
    }
  });

  it("counts who has been fetched, and leads over the sea until that is everybody", () => {
    expect(rescuePlace(half, "snow", false)).toMatchObject({ id: "sea", state: "open", found: homeSoFar(half), total: 200 });
    expect(homeSoFar(half)).toBeGreaterThan(50);
    expect(rescuePlace(home, "snow", false)).toMatchObject({ id: "party", name: "Big Party", state: "open", found: 200, total: 200 });
  });

  it("is where he is, at the party", () => {
    expect(rescuePlace(home, "party", false)).toMatchObject({ id: "party", state: "here" });
    // The card is not to be had over the sea; but there it would be the place he is in as well.
    expect(rescuePlace(half, "sea", false)).toMatchObject({ id: "sea", state: "here" });
    expect(rescuePlace(home, "sea", false)).toMatchObject({ id: "sea", name: "Big Rescue", state: "here" });
  });
});
