import { describe, expect, it } from "vitest";
import { CUP_FIELD } from "@/game/logic/cupField";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS, TO_BRING_HOME, isGuestWorld, passenger, passengersOf } from "./cast";

describe("everybody who is brought home", () => {
  it("lives on one of the eighteen islands around the airfield", () => {
    expect(GUEST_WORLDS).toEqual(ALL_WORLDS.map((world) => world.id).filter((id) => id !== "airfield"));
    expect(GUEST_WORLDS).toHaveLength(18);
    expect(isGuestWorld("forest")).toBe(true);
    expect(isGuestWorld("airfield")).toBe(false);
  });

  it("is two hundred animals, each of them once", () => {
    expect(TO_BRING_HOME).toBe(200);
    expect(EVERYBODY).toHaveLength(200);
    expect(new Set(EVERYBODY.map((one) => one.id)).size).toBe(200);
    expect(GUEST_WORLDS.flatMap((world) => passengersOf(world))).toEqual(EVERYBODY);
  });

  it("is every friend and every little one of every island, by the name a child knows", () => {
    for (const world of GUEST_WORLDS) {
      const { npcs, mission } = getWorld(world);
      const aboard = passengersOf(world);
      expect(aboard.filter((one) => one.kind === "friend").map((one) => one.id), world).toEqual(npcs.map((npc) => npc.id));
      expect(aboard.filter((one) => one.kind === "friend").map((one) => one.name), world).toEqual(npcs.map((npc) => npc.name.split(" ")[0]));
      expect(aboard.filter((one) => one.kind === "little").map((one) => one.id), world).toEqual(mission.littleOnes.map((little) => little.id));
      expect(aboard.filter((one) => one.kind === "little").map((one) => one.name), world).toEqual(mission.littleOnes.map((little) => little.name));
      for (const one of aboard) expect(one.world, one.id).toBe(world);
    }
  });

  it("is everybody who races in the Cup, but for those who are at the airfield already", () => {
    const here = new Set<string>(getWorld("airfield").npcs.map((npc) => npc.id));
    for (const racer of CUP_FIELD) expect(EVERYBODY.some((one) => one.id === racer), racer).toBe(!here.has(racer));
  });

  it("is also those whom Milo has only raced or ridden", () => {
    const guests = EVERYBODY.filter((one) => one.kind === "guest").map((one) => one.name);
    expect(guests).toEqual([
      "Barley", "Bramble", "Clover",
      "Skip", "Pepper", "Monty",
      "Tansy", "Teasel",
      "Glint", "Twizzle", "Sunbeam", "Shimmer",
      "Domino", "Esme's pony", "Leo's pony", "Tabitha's pony", "Cordelia's pony", "Percy's pony", "Walter's pony", "Pandora's pony",
    ]);
  });

  it("lists the friends of an island first, then its guests, then its little ones", () => {
    const order = { friend: 0, guest: 1, little: 2 };
    for (const world of GUEST_WORLDS) {
      const kinds = passengersOf(world).map((one) => order[one.kind]);
      expect(kinds, world).toEqual([...kinds].sort((a, b) => a - b));
    }
  });

  it("has a name each, that fits a small plate", () => {
    for (const { id, name } of EVERYBODY) {
      expect(name.trim(), id).toBe(name);
      expect(name.length, name).toBeGreaterThan(1);
      expect(name.length, name).toBeLessThanOrEqual(16);
    }
  });

  it("can be asked for by id", () => {
    expect(passenger("olive")).toEqual({ id: "olive", name: "Olive", world: "forest", kind: "friend", species: "owl" });
    expect(passenger("pony-domino").world).toBe("castle");
    // Whoever is at home already, and the lambs.
    expect(passenger("suki").world).toBe("airfield");
    expect(passenger("lamb-blue-1").world).toBe("peaks");
    expect(() => passenger("milo")).toThrow();
  });

  it("does not count Lola's lambs, for whoever counts them falls asleep", () => {
    expect(EXTRAS).toHaveLength(6);
    for (const lamb of EXTRAS) {
      expect(lamb.world).toBe("peaks");
      expect(EVERYBODY.some((one) => one.id === lamb.id)).toBe(false);
    }
  });

  it("is waited for at home by the seven friends and the five gliders of the airfield", () => {
    const { npcs, mission } = getWorld("airfield");
    expect(HOSTS.map((one) => one.id)).toEqual([...npcs, ...mission.littleOnes].map((one) => one.id));
    expect(HOSTS).toHaveLength(12);
  });
});
