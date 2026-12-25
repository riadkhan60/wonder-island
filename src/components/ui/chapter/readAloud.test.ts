/** Whole flights over the sea and whole parties, with everything read aloud: what is heard is what stands on the screen, and nothing worth knowing is left unsaid. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { audio } from "@/game/audio/audio";
import { connectAudio, sayingTime } from "@/game/audio/director";
import { voice } from "@/game/audio/voice";
import { GUEST_WORLDS, passengersOf, type GuestWorld } from "@/game/chapter/cast";
import type { PartyEvent, PartyInput } from "@/game/chapter/party";
import { NAMED, PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import type { SeaEvent } from "@/game/chapter/rescue";
import { partyByTheWay, partyWelcome, partyWords, seaByTheWay, seaWelcome, seaWords } from "@/game/chapter/words";
import type { ActionWords } from "@/game/logic/actionWords";
import { bringHome } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { ace, idle, keys, slow, type SeaChild } from "@/test/bigRescue";
import { invitedProgress } from "@/test/invited";
import { captions } from "../play/captions";

const FRAME = 1 / 30;
const game = () => useGameStore.getState();
let disconnect: () => void;

interface Said {
  line: string;
  from: number;
  /** When it is over, or was cut off. */
  until: number;
  full: boolean;
}
interface Told<Event> {
  event: Event;
  at: number;
  words: ActionWords | null;
  /** Whether the words were put on the screen. */
  shown: boolean;
}

let said: Said[] = [];
const cut = () => {
  const last = said[said.length - 1];
  if (last && last.until > Date.now()) Object.assign(last, { until: Date.now(), full: false });
};
/** The line as it was heard after something had happened, within so many seconds. */
const heard = ({ words, at }: Told<unknown>, within: number) => said.find(({ line, from }) => line === words?.line && from >= at - 1 && from <= at + within * 1000);

beforeEach(() => {
  vi.useFakeTimers();
  said = [];
  vi.spyOn(audio, "play").mockImplementation(() => {});
  vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  vi.spyOn(voice, "speak").mockImplementation((line) => {
    cut();
    said.push({ line, from: Date.now(), until: Date.now() + sayingTime(line), full: true });
  });
  vi.spyOn(voice, "stop").mockImplementation(cut);
  runtime.time = 100;
  disconnect = connectAudio();
});
afterEach(() => {
  disconnect();
  gameEvents.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** He sets out with so many islands fetched already, and everything that happens is written down with the words that belong to it. */
function setOut<Event extends SeaEvent | PartyEvent>(to: "sea" | "party", home: readonly GuestWorld[], type: "sea-event" | "party-event", wordsOf: (event: Event) => ActionWords | null, byTheWay: (event: Event) => boolean, welcome: () => string): Told<Event>[] {
  useProgressStore.setState({ progress: home.reduce(bringHome, invitedProgress()), world: "airfield" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  game().setWorldReady(true);
  game().play();
  const told: Told<Event>[] = [];
  const screen = captions(byTheWay);
  gameEvents.on(type, (event) => {
    const words = wordsOf(event as Event);
    told.push({ event: event as Event, at: Date.now(), words, shown: words !== null && screen.takes(event as Event, words.line) });
  });
  expect(game().takeOff(to)).toBe(true);
  expect(game().travel(to)).toBe(true);
  screen.says(welcome());
  game().setWorldReady(true);
  game().land();
  return told;
}
const pass = () => {
  vi.advanceTimersByTime(FRAME * 1000);
  runtime.time += FRAME;
};

/** What is true of every word that is said: it stands on the screen, or did when it was its turn, and a remark by the way cuts nobody off. */
function sayWhatIsShown(told: readonly Told<never>[], welcome: string, byTheWay: (event: never) => boolean): void {
  const shown = new Set([welcome, ...told.filter((one) => one.shown).map(({ words }) => words!.line)]);
  expect(said.filter(({ line }) => !shown.has(line)).map(({ line }) => line)).toEqual([]);
  const remarks = new Set(told.filter(({ event, words }) => words && byTheWay(event)).map(({ words }) => words!.line));
  const cutOff = said.filter(({ full }, i) => !full && remarks.has(said[i + 1]?.line)).map(({ line }) => line);
  expect(cutOff).toEqual([]);
}

describe("over the wide sea", () => {
  type OverSea = Told<SeaEvent>;
  function flight(child: SeaChild, home: readonly GuestWorld[], minutes: number): OverSea[] {
    const seaOf = () => {
      const { chapter } = game();
      if (chapter?.stage !== "sea") throw new Error("not at sea");
      return chapter.sea;
    };
    const told = setOut<SeaEvent>("sea", home, "sea-event", (event) => seaWords(event, seaOf()), seaByTheWay, () => seaWelcome(seaOf(), false));
    for (let t = 0; t < minutes * 60 && game().flight === null; t += FRAME) {
      pass();
      game().tickSea(runtime.time, child(seaOf()));
    }
    expect(game().flight).toBe("party");
    return told;
  }
  const HALF = GUEST_WORLDS.filter((_, i) => i % 2 === 0);
  const children: Record<string, [SeaChild, readonly GuestWorld[]]> = {
    "flies well, the whole way": [ace, []],
    "has the keys, the second half": [keys, HALF],
    "sees everything late, the second half": [slow(), HALF],
    "does nothing at all, the last five": [idle, GUEST_WORLDS.slice(0, 13)],
  };

  it.each(Object.keys(children))("a child who %s, hears every island named and every call that matters", (name) => {
    const [child, home] = children[name];
    const told = flight(child, home, 40);
    expect(said[0]).toMatchObject({ full: true });
    expect(said[0].line).toContain("Follow the arrow");
    sayWhatIsShown(told as Told<never>[], said[0].line, seaByTheWay);

    const of = <T extends SeaEvent["type"]>(type: T) => told.filter((one): one is Told<Extract<SeaEvent, { type: T }>> => one.event.type === type);
    const islands = GUEST_WORLDS.length - home.length;
    const faults: string[] = [];
    const wants = (one: OverSea, within: number, why = "") => {
      const line = heard(one, within);
      if (!line?.full) faults.push(`${one.words?.line} ${line ? `cut after ${line.until - line.from} ms` : "never said"} ${why}`);
    };
    // The moment its cloud is awake each island is named, and nothing is said over that.
    expect(of("wakes")).toHaveLength(islands);
    for (const wakes of of("wakes")) wants(wakes, 0);
    // What there is to do, or the riddle, is heard to its end, or the cloud is awake before that.
    for (const near of of("near")) {
      const awake = of("wakes").find(({ event, at }) => event.world === near.event.world && at >= near.at)!.at;
      const line = heard(near, 4);
      if (line ? !line.full && line.until < awake : awake - near.at > 4000) faults.push(`${near.words!.line} was not heard`);
    }
    // Whoever has just come aboard, whom to fetch, and how many are flying along.
    for (const first of of("aboard").filter(({ words }) => words)) wants(first, 1);
    for (const fetch of of("fetch").filter(({ words }) => words)) {
      const all = of("caught").find(({ event, at }) => event.world === fetch.event.world && event.left === 0 && at >= fetch.at)!.at;
      if (all - fetch.at > 4500) wants(fetch, 1.5);
    }
    for (const last of of("caught").filter(({ event }) => event.left === 0)) wants(last, 3.5);
    for (const together of of("together")) wants(together, 4);
    for (const type of ["everybody", "opens"] as const) for (const one of of(type)) wants(one, 4, type);
    // Every Hooray is answered at once. A child who shouts before everything has been told knows what to do.
    const cheers = of("cheer").filter(({ words }) => words);
    for (const cheer of cheers) if (!heard(cheer, 0)) faults.push(cheer.words!.line);
    for (const great of of("great")) if (heard(great, 4)?.until !== cheers[0].at) wants(great, 4);
    expect(faults).toEqual([]);
    for (const type of ["everybody", "great", "opens"] as const) expect(of(type), type).toHaveLength(1);
  }, 60_000);

  it("somebody is heard every little while: nobody flies on in silence, not knowing what there is to do", () => {
    const told = flight(ace, [], 40);
    const words = said.filter(({ full }) => full);
    const end = told[told.length - 1].at;
    let most = 0;
    words.forEach(({ until }, i) => (most = Math.max(most, (words[i + 1]?.from ?? end) - until)));
    // The way from one island to the next at its longest: the arrow points all the while, and the plate says what for.
    expect(most / 1000).toBeLessThan(25);
  }, 60_000);
});

describe("at the party", () => {
  /** A party with a child who goes from one place to the next, staying so many seconds at each; Quinn is asked at the end, and then the star is run to. */
  function party(places: readonly { x: number; z: number; stays: number }[], home = [...GUEST_WORLDS]): Told<PartyEvent>[] {
    const told = setOut<PartyEvent>("party", home, "party-event", (event) => partyWords(event), partyByTheWay, () => partyWelcome(false));
    const input = (milo: { x: number; z: number }): PartyInput => ({ milo: { ...PARTY_START, ...milo }, hands: true, hopped: false, ready: () => true });
    for (const { stays, ...milo } of places) {
      for (let t = 0; t < stays; t += FRAME) {
        pass();
        game().tickParty(runtime.time, input(milo));
      }
    }
    useGameStore.setState({ nearbyNpc: "quinn" });
    game().interact();
    for (let i = 0; i < 6 && game().dialog; i++) {
      vi.advanceTimersByTime(700);
      if (game().dialog!.index === game().dialog!.script.lines.length - 1) break;
      game().advanceDialog();
    }
    game().advanceDialog();
    for (let t = 0; t < 40 && told[told.length - 1]?.event.type !== "end"; t += FRAME) {
      pass();
      game().tickParty(runtime.time, input(told.some(({ event }) => event.type === "missing") && t > 14 ? STAR : { x: 2.6, z: 16.5 }));
    }
    for (let t = 0; t < 6; t += FRAME) pass();
    return told;
  }

  it("everybody he comes to is heard to say who they are, and Quinn, and every word of the photograph", () => {
    const friends = NAMED.filter(({ flies, who }) => !flies && who.world !== "airfield");
    const places = [...[0, 30, 60, 90, 120].map((i) => friends[i % friends.length]).map(({ x, z }) => ({ x: x + 1, z, stays: 3.5 })), { x: 0, z: 23.5, stays: 14 }];
    const told = party([{ x: 0, z: 23.5, stays: 11 }, ...places]);
    const talk = said.filter(({ line }) => line.startsWith("Skippity-hop! Everybody you know") || line.startsWith("I want us all"));
    expect(talk).toHaveLength(2);
    const events = said.filter((one) => !talk.includes(one));
    said = events;
    // Who somebody is stands on their plate for as long as he is beside them.
    sayWhatIsShown(told.map((one) => (one.event.type === "hello" ? { ...one, shown: true } : one)) as Told<never>[], partyWelcome(false), partyByTheWay);
    const of = (type: PartyEvent["type"]) => told.filter(({ event, words }) => event.type === type && words);
    const faults: string[] = [];
    for (const type of ["all-here", "calls", "gather", "missing", "smile", "click", "end"] as const) {
      expect(of(type).length, type).toBeGreaterThan(0);
      for (const one of of(type)) if (!heard(one, 4.5)?.full && !(type === "missing" && heard(one, 0))) faults.push(one.words!.line);
    }
    // He stays with each of them for three and a half seconds: whoever is not heard at once is heard as soon as Quinn has finished.
    const names = of("hello");
    expect(names.length).toBeGreaterThanOrEqual(5);
    for (const one of names) {
      const talking = events.find(({ from, until }) => from < one.at && until > one.at + 1);
      const still = talking === undefined || talking.until < one.at + 3400;
      if (still && !heard(one, 3.6)?.full) faults.push(one.words!.line);
    }
    expect(names.filter((one) => heard(one, 3.6)).length).toBeGreaterThanOrEqual(4);
    expect(faults).toEqual([]);
  }, 30_000);
});

describe("everybody", () => {
  it("has a line that is not too long to be said before the next thing happens", () => {
    for (const world of GUEST_WORLDS) {
      const first = passengersOf(world)[0];
      const { islands } = { islands: Object.fromEntries(GUEST_WORLDS.map((id) => [id, { stage: "asleep", caught: [null, null, null, null, null] }])) } as never as Parameters<typeof seaWords>[1];
      const line = (event: SeaEvent) => sayingTime(seaWords(event, { islands })!.line);
      // The cloud gets up in four seconds, and the first friend hops a good second before the little ones are asked for.
      expect(line({ type: "wakes", world }), world).toBeLessThan(4050);
      expect(line({ type: "aboard", world, who: first.id }), world).toBeLessThan(1600);
    }
  });
});
