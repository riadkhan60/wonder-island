/** Who is heard, and when, in the last chapter: nobody talks over anybody who has something to tell, and nothing is said that is over already. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_WORLDS, passengersOf, type GuestWorld } from "@/game/chapter/cast";
import { newField, tapOn, type FieldEvent, type FieldState } from "@/game/chapter/field";
import { newParty, type PartyEvent } from "@/game/chapter/party";
import { newSea, type SeaEvent, type SeaState } from "@/game/chapter/rescue";
import { fieldWelcome, fieldWords, nameWords, partyWelcome, partyWords, seaWelcome, seaWords } from "@/game/chapter/words";
import { bringHome, createProgress, takePhotograph } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { WORLD_IDS } from "@/game/world/types";
import { audio } from "./audio";
import { connectAudio, sayingTime } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
vi.spyOn(audio, "setMusic").mockImplementation(() => {});
vi.spyOn(audio, "setEngine").mockImplementation(() => {});

/** Something that was said: from when, until when, and whether it was heard to its end. */
interface Said {
  line: string;
  from: number;
  until: number;
  full: boolean;
}
let said: Said[] = [];
/** Whoever was talking is cut off. */
const cut = () => {
  const last = said[said.length - 1];
  if (last && last.until > Date.now()) Object.assign(last, { until: Date.now(), full: false });
};
vi.spyOn(voice, "speak").mockImplementation((line) => {
  cut();
  said.push({ line, from: Date.now(), until: Date.now() + sayingTime(line), full: true });
});
vi.spyOn(voice, "stop").mockImplementation(cut);

const wait = (seconds: number) => vi.advanceTimersByTime(seconds * 1000);
const lines = () => said.map(({ line }) => line);
/** Said to its end, or how much of it was heard. */
const heard = () => said.map(({ line, full }) => (full ? line : `${line} …`));

const EVERYBODY = GUEST_WORLDS.reduce(bringHome, createProgress());
let sea: SeaState;
function atSea(home: readonly GuestWorld[] = [], over: Partial<SeaState> = {}): void {
  sea = { ...newSea(home, 100), ...over };
  useGameStore.setState({ chapter: { stage: "sea", sea }, flight: null });
}
const overSea = (event: SeaEvent) => {
  gameEvents.emit("sea-event", event);
  return seaWords(event, sea)?.line ?? null;
};
const atParty = (event: PartyEvent) => {
  gameEvents.emit("party-event", event);
  return partyWords(event)?.line ?? null;
};

beforeEach(() => {
  vi.useFakeTimers();
  said = [];
  play.mockClear();
  useProgressStore.setState({ progress: createProgress(), world: "airfield" });
  useGameStore.setState({ ...useGameStore.getInitialState(), phase: "playing", worldReady: true });
  disconnect = connectAudio();
  atSea();
});
afterEach(() => {
  disconnect();
  gameEvents.clear();
  vi.useRealTimers();
});

describe("as he comes out over the wide sea", () => {
  it("is told what there is to do, in the words on the screen, and nothing that was still to be said where he came from", () => {
    overSea({ type: "near", world: "forest" });
    wait(0.5);
    overSea({ type: "near", world: "snow" });
    gameEvents.emit("chapter", { stage: "sea", again: false });
    wait(30);
    expect(lines().slice(1)).toEqual([seaWelcome(sea, false)]);
    expect(said[1].full).toBe(true);
    expect(play.mock.calls.map(([id]) => id)).toContain("whoosh");
  });

  it("is told so in other words the next time, and when he flies it all again for fun", () => {
    atSea(["forest", "snow"]);
    gameEvents.emit("chapter", { stage: "sea", again: false });
    expect(lines()).toEqual([seaWelcome(sea, false)]);
    useProgressStore.setState({ progress: EVERYBODY });
    atSea();
    gameEvents.emit("chapter", { stage: "sea", again: true });
    expect(lines()[1]).toBe(seaWelcome(sea, true));
    expect(lines()[1]).not.toBe(lines()[0]);
  });

  it("hears that to its end, and only then what to do beside the first cloud", () => {
    gameEvents.emit("chapter", { stage: "sea", again: false });
    wait(2);
    const near = overSea({ type: "near", world: "forest" });
    wait(20);
    expect(heard()).toEqual([seaWelcome(sea, false), near]);
    expect(said[1].from - said[0].until).toBeLessThan(100);
  });
});

describe("while a cloud wakes up", () => {
  it("the snores that are left are counted aloud, but only while nobody else is talking", () => {
    const near = overSea({ type: "near", world: "forest" });
    wait(0.5);
    overSea({ type: "pop", world: "forest", snore: 0, note: 0, left: 4 });
    expect(lines()).toEqual([near]);
    wait(6);
    const pop = overSea({ type: "pop", world: "forest", snore: 1, note: 1, left: 3 });
    wait(3);
    expect(heard()).toEqual([near, pop]);
  });

  it("the name of the island is said the moment it is awake, even in the middle of the riddle", () => {
    atSea(["snow"]);
    const near = overSea({ type: "near", world: "forest" });
    wait(1.5);
    const wakes = overSea({ type: "wakes", world: "forest" });
    expect(said[1]).toMatchObject({ line: wakes, from: Date.now() });
    wait(10);
    expect(heard()).toEqual([`${near} …`, wakes]);
  });

  it("a riddle that is still waiting to be asked is not asked any more once its cloud is awake", () => {
    gameEvents.emit("chapter", { stage: "sea", again: false });
    overSea({ type: "near", world: "forest" });
    wait(1);
    const wakes = overSea({ type: "wakes", world: "forest" });
    wait(20);
    expect(lines()).toEqual([seaWelcome(sea, false), wakes]);
  });

  it("the friends are asked aboard once the island has been named, and then he is asked for the little ones", () => {
    const [first, second] = passengersOf("forest");
    const wakes = overSea({ type: "wakes", world: "forest" });
    // As long as it takes the cloud to get up.
    wait(4.05);
    const aboard = overSea({ type: "aboard", world: "forest", who: first.id });
    wait(0.35);
    expect(overSea({ type: "aboard", world: "forest", who: second.id })).toBeNull();
    wait(0.7);
    const fetch = overSea({ type: "fetch", world: "forest" });
    wait(10);
    expect(heard()).toEqual([wakes, aboard, fetch]);
  });

  it("every little one is named as it hops on, and nobody is asked for who is there already", () => {
    const little = passengersOf("forest").filter(({ kind }) => kind === "little");
    overSea({ type: "wakes", world: "forest" });
    wait(0.2);
    // Asked for while the island is still being named, and all of them fetched before that was over.
    const fetch = overSea({ type: "fetch", world: "forest" });
    const last = overSea({ type: "caught", world: "forest", who: little[2].id, left: 0 });
    wait(10);
    expect(lines()).not.toContain(fetch);
    expect(heard().slice(1)).toEqual([last]);
    // One after another they are all told.
    said = [];
    const told = little.map(({ id: who }, i) => {
      const line = overSea({ type: "caught", world: "forest", who, left: 2 - i });
      wait(3);
      return line;
    });
    expect(heard()).toEqual(told);
  });

  it("while one of the little ones is still out there he is asked to fetch them, also if the first is there already", () => {
    const [first] = passengersOf("forest").filter(({ kind }) => kind === "little");
    const wakes = overSea({ type: "wakes", world: "forest" });
    wait(0.2);
    const fetch = overSea({ type: "fetch", world: "forest" });
    overSea({ type: "caught", world: "forest", who: first.id, left: 2 });
    wait(10);
    expect(heard()).toEqual([wakes, fetch]);
  });

  it("how many are with him is said after that, to its end, and then that everybody is", () => {
    const [, , , pip] = passengersOf("forest");
    const caught = overSea({ type: "caught", world: "forest", who: pip.id, left: 0 });
    wait(1.1);
    const together = overSea({ type: "together", world: "forest", aboard: 200 });
    wait(4.4);
    const everybody = overSea({ type: "everybody" });
    wait(20);
    expect(heard()).toEqual([caught, together, everybody]);
  });

  it("what a child has asked to have read is heard to its end, and the news after it", () => {
    const hello = "Hello! I will read the words out loud.";
    gameEvents.emit("say", { text: hello });
    wait(0.3);
    const wakes = overSea({ type: "wakes", world: "forest" });
    wait(10);
    expect(heard()).toEqual([hello, wakes]);
  });

  it("a remark by the way is no reason for the news to wait", () => {
    const loop = overSea({ type: "loop" });
    wait(0.3);
    const wakes = overSea({ type: "wakes", world: "forest" });
    wait(10);
    expect(heard()).toEqual([`${loop} …`, wakes]);
  });

  it("the wind, a loop and a waggle are told by the way: not over somebody, nor afterwards", () => {
    const near = overSea({ type: "near", world: "forest" });
    for (const type of ["wind", "loop", "waggle", "edge"] as const) overSea({ type } as SeaEvent);
    wait(20);
    expect(heard()).toEqual([near]);
    for (const type of ["wind", "loop", "waggle", "edge"] as const) {
      const line = overSea({ type } as SeaEvent);
      expect(lines().pop(), type).toBe(line);
      wait(5);
    }
  });
});

describe("before the great cloud", () => {
  it("every Hooray is answered at once, however fast they come, and it is told that the cloud is awake", () => {
    const great = overSea({ type: "great" });
    wait(1.3);
    const once = overSea({ type: "cheer", n: 1 });
    wait(0.9);
    const twice = overSea({ type: "cheer", n: 2 });
    wait(0.9);
    expect(overSea({ type: "cheer", n: 3 })).toBeNull();
    const opens = overSea({ type: "opens" });
    expect(said[said.length - 1]).toMatchObject({ line: opens, from: Date.now() });
    wait(10);
    expect(heard()).toEqual([`${great} …`, `${once} …`, `${twice} …`, opens]);
  });
});

describe("at the party", () => {
  beforeEach(() => {
    useProgressStore.setState({ progress: EVERYBODY });
    useGameStore.setState({ chapter: { stage: "party", party: newParty(100, false) } });
  });

  it("he is welcomed, and welcomed back, in the words on the screen, and is told when everybody has come", () => {
    gameEvents.emit("chapter", { stage: "party", again: false });
    wait(3);
    const here = atParty({ type: "all-here" });
    wait(20);
    expect(heard()).toEqual([partyWelcome(false), here]);
    said = [];
    useProgressStore.setState({ progress: takePhotograph(EVERYBODY) });
    useGameStore.setState({ chapter: { stage: "party", party: newParty(100, true) } });
    gameEvents.emit("chapter", { stage: "party", again: true });
    expect(lines()).toEqual([partyWelcome(true)]);
  });

  /** The party goes on, with Milo beside somebody or nobody. */
  const beside = (near: string | null, seconds = 1) => {
    for (let t = 0; t < seconds; t += 0.05) {
      wait(0.05);
      useGameStore.setState((state) => (state.chapter?.stage === "party" ? { chapter: { stage: "party", party: { ...state.chapter.party, near, now: state.chapter.party.now + 0.05 } } } : {}));
    }
  };
  /** He comes to somebody. */
  const comesTo = (who: string) => {
    beside(who, 0.05);
    return atParty({ type: "hello", who });
  };

  it("whoever he comes to says who they are, and not over somebody else: as soon as they have finished, if he is still there", () => {
    const [olive, benny, poppy] = passengersOf("forest").map(({ id }) => id);
    const first = comesTo(olive);
    expect(first).toBe(nameWords(olive).line);
    expect(lines()).toEqual([first]);
    beside(olive, 1.3);
    const second = comesTo(benny);
    beside(benny, 3);
    const calls = atParty({ type: "calls" });
    beside(null, 1);
    // He runs past one while Quinn calls, and stays with the other.
    comesTo(olive);
    beside(olive, 1);
    beside(null, 0.5);
    const third = comesTo(poppy);
    beside(poppy, 10);
    expect(heard()).toEqual([first, second, calls, third]);
    expect(said[3].from - said[2].until).toBeLessThan(150);
    // Once each: nobody says it again and again.
    beside(poppy, 5);
    expect(said).toHaveLength(4);
  });

  it("whoever he has run past does not call their name after him", () => {
    const [olive] = passengersOf("forest").map(({ id }) => id);
    const calls = atParty({ type: "calls" });
    comesTo(olive);
    beside(olive, 1);
    beside(null, 10);
    expect(heard()).toEqual([calls]);
  });

  it("nor does anybody in the very moment in which a talk begins", () => {
    const [olive] = passengersOf("forest").map(({ id }) => id);
    const calls = atParty({ type: "calls" })!;
    comesTo(olive);
    wait(sayingTime(calls) / 1000 + 0.02);
    // The bubble is there first, and then its first line is read.
    useGameStore.setState({ dialog: { script: { speaker: "quinn", lines: ["Skippity-hop!"] }, index: 0 } });
    gameEvents.emit("dialog-line", { speaker: "quinn", text: "Skippity-hop!" });
    wait(10);
    expect(heard()).toEqual([calls, "Skippity-hop!"]);
    useGameStore.setState({ dialog: null });
  });

  it("nobody says their name into a talk, nor after it: he has met them by then", () => {
    const [olive] = passengersOf("forest").map(({ id }) => id);
    atParty({ type: "calls" });
    comesTo(olive);
    gameEvents.emit("dialog-line", { speaker: "quinn", text: "Skippity-hop!" });
    useGameStore.setState({ dialog: { script: { speaker: "quinn", lines: ["Skippity-hop!"] }, index: 0 } });
    beside(olive, 5);
    gameEvents.emit("dialog-closed", {});
    useGameStore.setState({ dialog: null });
    beside(olive, 5);
    expect(lines()).not.toContain(nameWords(olive).line);
  });

  it("Quinn lets somebody finish their name before calling him", () => {
    const [olive] = passengersOf("forest");
    const hello = comesTo(olive.id);
    wait(0.3);
    const calls = atParty({ type: "calls" });
    wait(10);
    expect(heard()).toEqual([hello, calls]);
  });

  it("a friend he talks with is not talked over, and what somebody was about to say goes unsaid", () => {
    const [olive] = passengersOf("forest");
    comesTo(olive.id);
    atParty({ type: "calls" });
    wait(0.2);
    gameEvents.emit("dialog-line", { speaker: "quinn", text: "Skippity-hop! Everybody you know is here, Milo!" });
    useGameStore.setState({ dialog: { script: { speaker: "quinn", lines: ["Skippity-hop! Everybody you know is here, Milo!"] }, index: 0 } });
    wait(0.5);
    atParty({ type: "all-here" });
    wait(20);
    expect(lines().slice(1)).toEqual(["Skippity-hop! Everybody you know is here, Milo!"]);
    expect(said[1].full).toBe(true);
    useGameStore.setState({ dialog: null });
  });

  it("the words of the photograph are said as it is taken, and take over from whatever was being said", () => {
    const calls = atParty({ type: "calls" });
    wait(1);
    const gather = atParty({ type: "gather" });
    wait(6);
    expect(atParty({ type: "click", n: 1 })).toBeNull();
    wait(4.6);
    const missing = atParty({ type: "missing" });
    // He is there in no time.
    wait(1.5);
    const smile = atParty({ type: "smile" });
    wait(2.2);
    const click = atParty({ type: "click", n: 2 });
    wait(4);
    const end = atParty({ type: "end" });
    wait(10);
    expect(heard()).toEqual([`${calls} …`, gather, `${missing} …`, smile, click, end]);
    for (const [line, next] of [[gather, 1], [smile, 3]] as const) expect(said[next]).toMatchObject({ line });
  });

  it("the click is told as it is heard, though somebody were still talking", () => {
    const smile = atParty({ type: "smile" });
    wait(0.8);
    const click = atParty({ type: "click", n: 2 });
    wait(10);
    expect(heard()).toEqual([`${smile} …`, click]);
  });

  it("a big leap to the star is told at once too, and he is reminded of the star before that", () => {
    const missing = atParty({ type: "missing" });
    wait(9);
    const reminds = atParty({ type: "reminds" });
    wait(1);
    const fetched = atParty({ type: "fetched" });
    wait(10);
    expect(heard()).toEqual([missing, `${reminds} …`, fetched]);
  });

  it("a name that is pressed on the last card is read at once, and so is the next one", () => {
    const [olive, benny] = passengersOf("forest").map(({ id }) => ({ who: id, line: nameWords(id).line }));
    atParty({ type: "end" });
    wait(0.5);
    gameEvents.emit("name-read", olive);
    expect(lines().pop()).toBe(olive.line);
    wait(0.4);
    gameEvents.emit("name-read", benny);
    wait(10);
    expect(heard().slice(1)).toEqual([`${olive.line} …`, benny.line]);
  });
});

describe("in Friendship Field", () => {
  const TOGETHER_NOW: FieldState = { ...newField(100, 0, false), stage: "together", came: Object.fromEntries(WORLD_IDS.map((world) => [world, 101])) as FieldState["came"] };
  const now = () => (useGameStore.getState().chapter as { field: FieldState }).field;
  const set = (over: Partial<FieldState>) => useGameStore.setState({ chapter: { stage: "field", field: { ...now(), ...over } } });
  const atField = (event: FieldEvent) => {
    gameEvents.emit("field-event", event);
    return fieldWords(event, now())?.line ?? null;
  };
  /** Time goes by, with Milo beside somebody or nobody. */
  const beside = (near: string | null, seconds = 1) => {
    for (let t = 0; t < seconds; t += 0.05) {
      wait(0.05);
      set({ near, now: now().now + 0.05 });
    }
  };
  /** He comes to stand beside somebody. */
  const comesTo = (who: string) => {
    beside(who, 0.05);
    return atField({ type: "hello", who });
  };
  /** Somebody is tapped. */
  const taps = (who: string) => {
    const { state, events } = tapOn(now(), who);
    useGameStore.setState({ chapter: { stage: "field", field: state } });
    return events.map(atField).pop()!;
  };
  const [olive, benny, poppy] = passengersOf("forest").map(({ id }) => id);

  beforeEach(() => {
    useProgressStore.setState({ progress: takePhotograph(EVERYBODY) });
    useGameStore.setState({ chapter: { stage: "field", field: TOGETHER_NOW } });
  });

  it("he is welcomed, and welcomed back, in the words on the screen, and is told when everybody is there", () => {
    gameEvents.emit("chapter", { stage: "field", again: false });
    wait(9);
    const here = atField({ type: "all-here" });
    wait(20);
    expect(heard()).toEqual([fieldWelcome(false), here]);
    said = [];
    gameEvents.emit("chapter", { stage: "field", again: true });
    expect(lines()).toEqual([fieldWelcome(true)]);
  });

  it("whoever he stands beside says who they are, and not over somebody else: as soon as they have finished, if he is still there", () => {
    const calls = atField({ type: "flowers", n: 1 });
    const first = comesTo(olive);
    beside(olive, 1);
    beside(null, 0.5);
    const second = comesTo(benny);
    beside(benny, 8);
    // He has run past Olive by the time it is quiet.
    expect(first).toBe(nameWords(olive).line);
    expect(heard()).toEqual([calls, second]);
  });

  it("whoever is tapped says so at once, whoever is talking: the child has asked who it is", () => {
    const flowers = atField({ type: "flowers", n: 2 });
    wait(0.6);
    const who = taps(poppy);
    expect(lines().pop()).toBe(nameWords(poppy).line);
    expect(who).toBe(nameWords(poppy).line);
    wait(0.3);
    const next = taps(benny);
    expect(lines().pop()).toBe(next);
    wait(20);
    // What was being told is told from its beginning afterwards.
    expect(heard()).toEqual([`${flowers} …`, `${who} …`, next, flowers]);
  });

  it("whoever has been tapped does not say it a second time when he stands beside them", () => {
    taps(poppy);
    beside(poppy, 6);
    expect(lines()).toEqual([nameWords(poppy).line]);
  });

  it("what they do at his call is told as they do it, in place of what was being said", () => {
    comesTo(olive);
    wait(0.4);
    const line = atField({ type: "calls", call: "line" });
    wait(0.8);
    const heart = atField({ type: "calls", call: "heart" });
    wait(10);
    expect(heard()).toEqual([`${nameWords(olive).line} …`, `${line} …`, heart]);
    // Nobody talks over it by the way.
    said = [];
    const hug = atField({ type: "calls", call: "hug" });
    wait(0.2);
    atField({ type: "wakes" });
    wait(10);
    expect(heard()).toEqual([hug]);
  });

  it("the flowers are told of when they all open, and what they are when it can be seen", () => {
    const flowers = atField({ type: "flowers", n: 2 });
    wait(0.5);
    set({ painted: { at: now().now, x: 0, z: 0 } });
    const paints = atField({ type: "paints", n: 0 });
    // As the camera goes up nothing more is said.
    expect(atField({ type: "up" })).toBeNull();
    wait(3.4);
    const picture = atField({ type: "picture", n: 0 });
    wait(10);
    expect(heard()).toEqual([`${flowers} …`, paints, picture]);
    // However slowly the words before it are read, it is told as it is seen.
    said = [];
    atField({ type: "paints", n: 0 });
    wait(0.4);
    atField({ type: "picture", n: 0 });
    wait(10);
    expect(heard()).toEqual([`${paints} …`, picture]);
    said = [];
    const buds = atField({ type: "buds", n: 1 });
    wait(10);
    expect(heard()).toEqual([buds]);
  });

  it("the naps are told of in a quiet moment only, and nothing is said of the camera while somebody is talking", () => {
    const dozes = atField({ type: "dozes" });
    wait(6);
    const wakes = atField({ type: "wakes" });
    wait(0.2);
    atField({ type: "up" });
    wait(10);
    expect(heard()).toEqual([dozes, wakes]);
    said = [];
    const up = atField({ type: "up" });
    wait(10);
    expect(heard()).toEqual([up]);
  });

  it("nobody says anything of the comings and goings that are only heard", () => {
    atField({ type: "comes", world: "forest" });
    atField({ type: "blooms", n: 3 });
    atField({ type: "follows" });
    atField({ type: "down" });
    expect(lines()).toEqual([]);
  });
});
