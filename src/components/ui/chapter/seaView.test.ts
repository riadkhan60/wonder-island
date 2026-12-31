/** What the screen shows during the flight over the sea: how many are with Milo, what is still to do at an island, the map, and what the hands are for. */
import { describe, expect, it } from "vitest";
import { GUEST_WORLDS, TO_BRING_HOME, passengersOf } from "@/game/chapter/cast";
import { littleOnesOf } from "@/game/chapter/adrift";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { snoresOf } from "@/game/chapter/snores";
import { seaHow } from "@/game/chapter/words";
import { ace, besideIsland, fly, halting, wild, type SeaChild } from "@/test/bigRescue";
import { seaView, type SeaView } from "./seaView";

interface Picture {
  view: SeaView;
  sea: SeaState;
}
/** Whole flights: every picture that is not the same as the one before, and how many there were in all. */
function filmOf(child: SeaChild): { film: Picture[]; all: number } {
  const film: Picture[] = [];
  let all = 0;
  let last = "";
  fly(child, {
    most: 40,
    look: (sea) => {
      const view = seaView(sea);
      const words = JSON.stringify(view);
      all++;
      if (words !== last) film.push({ view, sea });
      last = words;
    },
  });
  return { film, all };
}
const ACE = filmOf(ace);
const FILMS = [ACE, filmOf(halting), filmOf(wild(2))];

describe("the screen over the sea", () => {
  it("says how many are flying with him: more and more, and in the end all two hundred", () => {
    expect(seaView(newSea([], 0)).aboard).toBe(0);
    expect(seaView(newSea(GUEST_WORLDS.slice(0, 5), 0)).aboard).toBe(GUEST_WORLDS.slice(0, 5).reduce((sum, world) => sum + passengersOf(world).length, 0));
    for (const { film } of FILMS) {
      const told = film.map(({ view }) => view.aboard);
      expect(told).toEqual([...told].sort((a, b) => a - b));
    }
    expect(ACE.film[ACE.film.length - 1].view.aboard).toBe(TO_BRING_HOME);
  });

  it("counts what there is still to do at an island: first the snores, then the little ones", () => {
    const order = new Map<string, string[]>();
    for (const { task } of ACE.film.map(({ view }) => view)) {
      if (!task) continue;
      const { world, kind, done, of } = task;
      expect(of).toBe(kind === "snore" ? snoresOf(world) : littleOnesOf(world).length);
      expect(done).toBeGreaterThanOrEqual(0);
      expect(done).toBeLessThanOrEqual(of);
      const list = order.get(world) ?? [];
      const mark = `${kind} ${done}/${of}`;
      if (list[list.length - 1] !== mark) order.set(world, [...list, mark]);
    }
    expect([...order.keys()].sort()).toEqual([...GUEST_WORLDS].sort());
    for (const world of GUEST_WORLDS) {
      const [snores, little] = [snoresOf(world), littleOnesOf(world).length];
      expect(order.get(world), world).toEqual([
        ...Array.from({ length: snores + 1 }, (_, i) => `snore ${i}/${snores}`),
        ...Array.from({ length: little + 1 }, (_, i) => `little ${i}/${little}`),
      ]);
    }
  });

  it("counts nothing out on the open sea", () => {
    expect(seaView(newSea([], 0)).task).toBeNull();
    expect(seaView(besideIsland("forest")).task).toEqual({ world: "forest", kind: "snore", done: 0, of: 5 });
    // A cloud that has been fetched has nothing left to do.
    expect(seaView(besideIsland("forest", ["forest"])).task).toBeNull();
  });

  it("has the hands fly her, and at the great cloud shout Hooray; while something is shown they rest, but not as he looks back at the parade", () => {
    const order: string[] = [];
    for (const { view: { pad, rests, arrow }, sea } of ACE.film) {
      const now = `${sea.phase} ${sea.show?.kind ?? "-"}: ${pad}${rests ? " rests" : ""}${arrow ? " arrow" : ""}`;
      if (!order.includes(now)) order.push(now);
    }
    expect(order).toEqual(["flying -: fly arrow", "flying waking: fly rests", "flying joining: fly rests", "flying parade: fly", "round -: hooray", "opening -: null"]);
  });

  it("steps aside for the great cloud as it opens its eyes, and only then", () => {
    expect([...new Set(ACE.film.filter(({ view }) => view.aside).map(({ sea }) => sea.phase))]).toEqual(["opening"]);
    expect(ACE.film.filter(({ view }) => !view.aside).map(({ sea }) => sea.phase)).not.toContain("opening");
    // And it stays aside until the party begins.
    expect(ACE.film[ACE.film.length - 1].view.aside).toBe(true);
  });

  it("has every island on the map, asleep, awake or aboard, and none of them ever falls asleep again", () => {
    const first = seaView(newSea(["forest", "town"], 0));
    expect(first.islets).toHaveLength(18);
    expect(first.islets.map((state, i) => [GUEST_WORLDS[i], state]).filter(([, state]) => state !== "asleep")).toEqual([["forest", "aboard"], ["town", "aboard"]]);
    expect(first.awake).toBe(2);
    const steps = ["asleep", "awake", "aboard"];
    const met = new Set<string>();
    for (const { film } of FILMS) {
      film.forEach(({ view: { islets, awake, target }, sea }, i) => {
        const was = film[i - 1]?.view.islets ?? islets;
        islets.forEach((state) => met.add(state));
        expect(islets.every((state, k) => steps.indexOf(state) >= steps.indexOf(was[k]))).toBe(true);
        expect(awake).toBe(islets.filter((state) => state !== "asleep").length);
        expect(target).toBe(sea.target);
      });
    }
    expect([...met].sort()).toEqual([...steps].sort());
  });

  it("says what there is to do", () => {
    const sea = besideIsland("snow", ["forest"]);
    expect(seaView(sea).how).toBe(seaHow(sea));
  });

  it("changes only now and then, so that the page is seldom drawn again", () => {
    expect(ACE.all).toBeGreaterThan(10000);
    // Snores, little ones, islands, and what is shown: some three hundred in ten minutes.
    expect(ACE.film.length).toBeLessThan(340);
  });
});
