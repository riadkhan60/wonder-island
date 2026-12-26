/** Who sounds like what: everybody Milo brings to the party has a voice, and it is the one he knows them by. */
import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS, passenger, passengersOf } from "@/game/chapter/cast";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { SFX_IDS } from "./audio";
import { PAGES } from "../storybook/pages";
import { GREETINGS, PEEPS, storyVoice, voiceOf } from "./voices";

const everyone = [...EVERYBODY, ...HOSTS, ...EXTRAS];
const guests = (world: WorldId) => [...passengersOf(world as "peaks"), ...EXTRAS].filter((one) => one.world === world && one.kind === "guest");

describe("everybody's own voice", () => {
  it("is what a friend says hello with", () => {
    const friends = everyone.filter(({ kind }) => kind === "friend");
    expect(friends).toHaveLength(105);
    for (const { id, species } of friends) expect(voiceOf(id), id).toEqual([GREETINGS[species!]]);
    expect(voiceOf("olive")).toEqual(["hoot"]);
    expect(voiceOf("quinn")).toEqual(["skippity"]);
  });

  it("is the peep that a little one of its kind is found by", () => {
    const little = everyone.filter(({ kind }) => kind === "little");
    expect(little).toHaveLength(87);
    for (const { id, world } of little) expect(voiceOf(id), id).toEqual(["peep", { rate: PEEPS[getWorld(world).mission.kind] }]);
  });

  it("is that of their kind for those whom he has raced or ridden, and for Lola's lambs", () => {
    const sound = (id: string) => voiceOf(id)[0];
    // As one of them is heard when he gets past them on the sled run, and as Domino greets him.
    for (const { id } of guests("peaks")) expect(sound(id), id).toBe(id.startsWith("lamb-") ? "baa" : "chirp");
    for (const { id } of guests("castle")) expect(sound(id), id).toBe("whicker");
    expect(voiceOf("pony-domino")).toEqual(["whicker"]);
    for (const { id } of guests("garden")) expect(sound(id), id).toBe(GREETINGS.dragonfly);
    for (const { id } of guests("railway")) expect(sound(id), id).toBe(GREETINGS.ferret);
    // A hare, a meerkat and a tortoise.
    expect(guests("canyon").map(({ id }) => sound(id))).toEqual([GREETINGS.hamster, GREETINGS.meerkat, GREETINGS.turtle]);
  });

  it("is a little different for each of them, where there are several of a kind", () => {
    for (const world of ["peaks", "canyon", "railway", "garden", "castle"] as const) {
      const heard = guests(world).map(({ id }) => JSON.stringify(voiceOf(id)));
      expect(heard.length, world).toBeGreaterThan(1);
      expect(new Set(heard).size, world).toBe(heard.length);
    }
  });

  it("is one that the game has, and is not played so fast or so slowly that nobody would know it", () => {
    for (const { id } of everyone) {
      const [sound, options = {}] = voiceOf(id);
      expect(SFX_IDS, id).toContain(sound);
      expect(options.rate ?? 1, id).toBeGreaterThanOrEqual(0.75);
      expect(options.rate ?? 1, id).toBeLessThanOrEqual(1.55);
      expect(options.volume, id).toBeUndefined();
    }
    expect(() => voiceOf("nobody")).toThrow();
    expect(passenger("pony-domino").name).toBe("Domino");
  });
});

describe("the voices of the storybook", () => {
  it("are those of the game: whoever is tapped in a picture says hello as they always do", () => {
    for (const { who } of PAGES) if (who !== "milo") expect(storyVoice(who), who).toEqual(voiceOf(who));
  });

  it("let Milo be heard as he is whenever he hops", () => {
    expect(storyVoice("milo")).toEqual(["jump"]);
  });
});
