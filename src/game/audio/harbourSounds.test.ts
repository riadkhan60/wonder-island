import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { startActivity, type ActivityEvent } from "@/game/logic/activities";
import { startCompass } from "@/game/logic/captainsCompass";
import { COMPASS_COURSE } from "@/game/logic/harbourSite";
import { createProgress } from "@/game/logic/progression";
import { REGATTA_BOATS } from "@/game/logic/regatta";
import { vehicleIn } from "@/game/logic/vehicles";
import { parkedKart } from "@/game/logic/kart";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import type { ActionGameId, NpcId } from "@/game/world/types";
import { audio, SFX_IDS } from "./audio";
import { connectAudio } from "./director";
import { answersHarbourCall, settlesHarbourCall } from "./harbourSounds";
import { voice } from "./voice";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;
let speak: MockInstance<typeof voice.speak>;
let setMusic: MockInstance<typeof audio.setMusic>;
let setEngine: MockInstance<typeof audio.setEngine>;

const played = () => play.mock.calls.map(([id]) => id);
/** The sounds one event of a game makes. */
function heard(event: ActivityEvent): string[] {
  play.mockClear();
  gameEvents.emit("activity-event", event);
  return played();
}
function playing(id: ActionGameId) {
  useGameStore.setState({ activity: { id, round: 1, game: startActivity(id, 1, 7, 0), status: "playing", leaving: false } });
}

beforeEach(() => {
  gameEvents.clear();
  useProgressStore.setState({ progress: createProgress(), world: "harbour" });
  useGameStore.setState({ activity: null, drive: null, phase: "playing" });
  play = vi.spyOn(audio, "play").mockImplementation(() => {});
  speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
  vi.spyOn(voice, "stop").mockImplementation(() => {});
  setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  disconnect = connectAudio();
});

afterEach(() => {
  disconnect();
  useGameStore.setState({ activity: null, drive: null, phase: "menu" });
  vi.restoreAllMocks();
});

describe("the sounds of Puffin Harbour", () => {
  it("has a tune of its own", () => {
    expect(setMusic.mock.lastCall).toEqual(["music-harbour"]);
  });

  it("each friend says hello with a sound no other friend has", () => {
    const sounds: [NpcId, string][] = [
      ["marnie", "arrr"],
      ["gulliver", "ahoy"],
      ["sylvie", "craw"],
      ["lottie", "snip"],
      ["winnie", "hoom"],
      ["hector", "ork"],
      ["flora", "gabble"],
    ];
    for (const [speaker, sound] of sounds) {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      expect(played(), speaker).toEqual([sound]);
      gameEvents.emit("dialog-closed", {});
    }
  });

  it("a puffling peeps low for so small a bird, between a trike and a pup", () => {
    for (const kind of ["trike", "puffling", "pup"] as const) gameEvents.emit("little-one-found", { id: kind, name: "Pip", kind, count: 1, total: 5 });
    const rates = play.mock.calls.map((call) => call[1]?.rate ?? 1);
    expect(played()).toEqual(["peep", "peep", "peep"]);
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[1]).toBeLessThan(rates[2]);
  });

  it("a net is mended with a sound of its own", () => {
    gameEvents.emit("job-done", { id: "spot", kind: "mend", count: 2, total: 6 });
    expect(played()).toEqual(["mend"]);
  });

  it("the regatta starts like every race, rings its buoys and is gentle about another buoy", () => {
    playing("sailing");
    expect(heard({ game: "sailing", event: { type: "ready" } })).toEqual(["boop"]);
    expect(heard({ game: "sailing", event: { type: "go", next: 1, point: "north" } })).toEqual(["boop"]);
    expect(heard({ game: "sailing", event: { type: "buoy", buoy: 1, next: 2, point: "north" } })).toEqual(["buoy"]);
    expect(heard({ game: "sailing", event: { type: "lap", lap: 2, last: false } })).toEqual(["lap"]);
    expect(heard({ game: "sailing", event: { type: "lap", lap: 3, last: true } })).toEqual(["ding"]);
    expect(heard({ game: "sailing", event: { type: "astray", at: 3, next: 2, point: "west" } })).toEqual(["tryagain"]);
    expect(heard({ game: "sailing", event: { type: "nudge", boat: REGATTA_BOATS[1], speed: 2 } })).toEqual(["bonk"]);
    expect(heard({ game: "sailing", event: { type: "home", boat: REGATTA_BOATS[1], placing: 1 } })).toEqual([]);
    expect(heard({ game: "sailing", event: { type: "finish", placing: 4, boats: 4 } })).toEqual(["shipbell"]);
  });

  it("Sylvie's squares ring in, chime when found, and are gentle elsewhere", () => {
    playing("charting");
    expect(heard({ game: "charting", event: { type: "ask", clue: startCompass(1, 1, 0, COMPASS_COURSE).clue, number: 1, first: false } })).toEqual(["callout"]);
    expect(heard({ game: "charting", event: { type: "reached", square: { col: 0, row: 0 }, right: 1, need: 3 } })).toEqual(["correct"]);
    expect(heard({ game: "charting", event: { type: "other", square: { col: 0, row: 0 }, stops: 1 } })).toEqual(["tryagain"]);
    expect(heard({ game: "charting", event: { type: "kart", event: { type: "bump", x: 0, z: 0, speed: 3 } } })).toEqual(["bonk"]);
    expect(heard({ game: "charting", event: { type: "finish" } })).toEqual(["shipbell"]);
  });

  it("coins clink, crates knock and chalk squeaks softly, a try that comes to something else is gentle, and the right one chimes", () => {
    playing("paying");
    expect(heard({ game: "paying", event: { type: "coin", coin: 5, total: 5 } })).toEqual(["coin"]);
    expect(heard({ game: "paying", event: { type: "off", given: 5, due: 6, task: "pay" } })).toEqual(["tryagain"]);
    expect(heard({ game: "paying", event: { type: "many", given: 6, coins: 6, best: 2 } })).toEqual(["tryagain"]);
    expect(heard({ game: "paying", event: { type: "right", task: "pay", due: 6, coins: 2, right: 1, need: 3 } })).toEqual(["correct"]);
    playing("sharing");
    expect(heard({ game: "sharing", event: { type: "load", boat: 0, crates: 1, left: 5 } })).toEqual(["stow"]);
    expect(heard({ game: "sharing", event: { type: "uneven", most: 3, least: 1, boatMost: 0, boatLeast: 1 } })).toEqual(["tryagain"]);
    playing("mooring");
    expect(heard({ game: "mooring", event: { type: "lay", laid: 1 } })).toEqual(["stow"]);
    expect(heard({ game: "mooring", event: { type: "short", laid: 1 } })).toEqual(["tryagain"]);
    expect(heard({ game: "mooring", event: { type: "measured", length: 4, unit: "crate", boat: 0 } })).toEqual(["correct"]);
    playing("tallying");
    expect(heard({ game: "tallying", event: { type: "mark", item: "shell", marks: 1 } })).toEqual(["chalk"]);
    expect(heard({ game: "tallying", event: { type: "other", item: "shell", pressed: "weed" } })).toEqual(["tryagain"]);
    for (const game of ["paying", "sharing", "mooring", "tallying"] as const) expect(heard({ game, event: { type: "finish" } })).toEqual(["shipbell"]);
  });

  it("a press that can do nothing just now still answers, softly", () => {
    for (const [game, whys] of [["paying", ["full", "empty"]], ["sharing", ["wharf", "full", "empty"]], ["mooring", ["full", "empty"]]] as const) {
      playing(game);
      for (const why of whys) {
        expect(heard({ game, event: { type: "nudge", why } } as ActivityEvent), `${game} ${why}`).toEqual(["boop"]);
        expect(play.mock.calls[0][1]!.volume!).toBeLessThan(1);
      }
    }
  });

  it("the fifth mark, which crosses the other four, sounds longer and lower", () => {
    playing("tallying");
    heard({ game: "tallying", event: { type: "mark", item: "shell", marks: 4 } });
    const four = play.mock.calls[0][1]?.rate ?? 1;
    heard({ game: "tallying", event: { type: "mark", item: "shell", marks: 5 } });
    expect(play.mock.calls[0][1]!.rate!).toBeLessThan(four * 0.85);
  });

  it("dearer coins clink lower", () => {
    playing("paying");
    const rates = ([1, 2, 5, 10, 20] as const).map((coin) => {
      heard({ game: "paying", event: { type: "coin", coin, total: coin } });
      return play.mock.calls[0][1]!.rate!;
    });
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeLessThan(rates[i - 1]);
  });

  it("the friends' words still follow the sounds", () => {
    playing("paying");
    heard({ game: "paying", event: { type: "off", given: 5, due: 6, task: "pay" } });
    expect(speak).toHaveBeenCalled();
  });

  it("a question is old news once it is answered right, and still to be heard after any other try; the regatta asks none", () => {
    const right: ActivityEvent = { game: "paying", event: { type: "right", task: "pay", due: 6, coins: 2, right: 1, need: 3 } };
    const off: ActivityEvent = { game: "paying", event: { type: "off", given: 5, due: 6, task: "pay" } };
    const coin: ActivityEvent = { game: "paying", event: { type: "coin", coin: 5, total: 5 } };
    const astray: ActivityEvent = { game: "sailing", event: { type: "astray", at: 3, next: 2, point: "west" } };
    const answers = (e: ActivityEvent) => answersHarbourCall(e as Parameters<typeof answersHarbourCall>[0]);
    const settles = (e: ActivityEvent) => settlesHarbourCall(e as Parameters<typeof settlesHarbourCall>[0]);
    expect([right, off, coin, astray].map(answers)).toEqual([true, true, false, false]);
    expect([right, off, coin, astray].map(settles)).toEqual([true, false, false, false]);
  });

  it("Milo's boat putters lower and more softly than the kart", () => {
    const at = (world: "harbour" | "canyon") => {
      const vehicle = vehicleIn(world)!;
      const kart = { ...parkedKart(vehicle.home, vehicle.roads) };
      useProgressStore.setState({ world });
      useGameStore.setState({ drive: { mode: "driving", kart } as never });
      const last = setEngine.mock.lastCall![0]!;
      useGameStore.setState({ drive: null });
      return last;
    };
    const boat = at("harbour");
    const kart = at("canyon");
    expect(boat.rate).toBeLessThan(kart.rate * 0.85);
    expect(boat.volume).toBeLessThan(kart.volume);
  });

  it("no sound has the name of another", () => {
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});
