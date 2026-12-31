/** What the last chapter sounds like: the snores and the yawns over the wide sea, everybody who comes along, the party, and Friendship Field with everybody running after Milo. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVERYBODY, GUEST_WORLDS, HOSTS, passengersOf, type GuestWorld } from "@/game/chapter/cast";
import { newField, TOGETHER, type FieldEvent, type FieldState } from "@/game/chapter/field";
import { MOTIFS } from "@/game/chapter/motifs";
import { COMING, newParty, type PartyEvent } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { newSea, RESCUE, type SeaEvent, type SeaState } from "@/game/chapter/rescue";
import { inTheAir, isletOf } from "@/game/chapter/sea";
import { BREATH, risen, snoresOf } from "@/game/chapter/snores";
import { createProgress } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { everybodyRound, NOTHING_GOES_ON } from "@/test/onTheField";
import { planeHum } from "./airfieldSounds";
import { audio, SFX_IDS, type PlayOptions, type SfxId } from "./audio";
import { Sleepers } from "./chapterSounds";
import { feetSound, Naps } from "./fieldSounds";
import { connectAudio } from "./director";
import { voice } from "./voice";
import { voiceOf } from "./voices";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});

/** Something that was heard: how fast and how loud it was played, and how many milliseconds after what it belongs to. */
interface Heard {
  id: SfxId;
  rate: number;
  volume: number;
  at: number;
}
let heard: Heard[] = [];
let from = 0;
const game = () => useGameStore.getState();
const up = (semitones: number) => 2 ** (semitones / 12);
const ids = (all: readonly Heard[]) => all.map(({ id }) => id);
const only = (all: readonly Heard[], id: SfxId) => all.filter((one) => one.id === id);
/** What is heard as something happens, and in the seconds after it. */
function listen(what: () => void, seconds = 3): Heard[] {
  [heard, from] = [[], Date.now()];
  what();
  vi.advanceTimersByTime(seconds * 1000);
  return heard;
}
const overSea = (...events: SeaEvent[]) => listen(() => events.forEach((event) => gameEvents.emit("sea-event", event)));
const atParty = (...events: PartyEvent[]) => listen(() => events.forEach((event) => gameEvents.emit("party-event", event)));
const atField = (...events: FieldEvent[]) => listen(() => events.forEach((event) => gameEvents.emit("field-event", event)));
/** Out over the sea with so many islands fetched, and whatever else is to be so. */
function atSea(home: readonly GuestWorld[] = [], over: Partial<SeaState> = {}): void {
  useGameStore.setState({ chapter: { stage: "sea", sea: { ...newSea(home, 100), ...over } } });
}
const inOrder = (values: readonly number[]) => values.every((value, i) => i === 0 || value >= values[i - 1] - 1e-9);

beforeEach(() => {
  vi.useFakeTimers();
  useProgressStore.setState({ progress: createProgress(), world: "airfield" });
  useGameStore.setState({ ...useGameStore.getInitialState(), phase: "playing", worldReady: true });
  play.mockImplementation((id, { rate = 1, volume = 1 }: PlayOptions = {}) => void heard.push({ id, rate, volume, at: Date.now() - from }));
  for (const spy of [setMusic, setEngine, speak]) spy.mockClear();
  disconnect = connectAudio();
  atSea();
});
afterEach(() => {
  disconnect();
  gameEvents.clear();
  vi.useRealTimers();
});

describe("waking a cloud", () => {
  it.each(GUEST_WORLDS)("%s: each snore pops, and rings the next note of the island's own tune", (world) => {
    for (let note = 0; note < snoresOf(world) - 1; note++) {
      const sounds = overSea({ type: "pop", world, snore: 0, note, left: snoresOf(world) - 1 - note });
      expect(ids(sounds)).toEqual(["bubbleoff", "chime"]);
      const [pop, chime] = sounds;
      expect(pop.at).toBe(0);
      expect(chime.rate).toBeCloseTo(up(MOTIFS[world][note]), 6);
      // The note is what counts, and it comes as the bubble does.
      expect(chime.at).toBeLessThanOrEqual(120);
      expect(chime.volume).toBeGreaterThan(pop.volume * 0.9);
    }
  });

  it.each(GUEST_WORLDS)("%s: at the last of them the cloud yawns, and its tune is rung once from its beginning, before it gets up", (world) => {
    const last = snoresOf(world) - 1;
    const sounds = overSea({ type: "pop", world, snore: 0, note: last, left: 0 }, { type: "wakes", world });
    expect(only(sounds, "cloudyawn")).toHaveLength(1);
    expect(only(sounds, "cloudyawn")[0].at).toBeLessThan(400);
    const [snore, ...tune] = only(sounds, "chime");
    expect(snore.rate).toBeCloseTo(up(MOTIFS[world][last]), 6);
    expect(tune.map(({ rate }) => Math.round(12 * Math.log2(rate)))).toEqual([...MOTIFS[world]]);
    // First the last snore is heard, then all of it, a little softer, note by note.
    expect(tune[0].at - snore.at).toBeGreaterThanOrEqual(300);
    tune.slice(1).forEach(({ at }, i) => {
      expect(at - tune[i].at).toBeGreaterThanOrEqual(120);
      expect(at - tune[i].at).toBeLessThanOrEqual(200);
    });
    expect(tune[tune.length - 1].at).toBeLessThanOrEqual(RESCUE.wakes * 1000);
    for (const { volume } of tune) expect(volume).toBeLessThan(snore.volume);
  });

  it("floats up with a sound of its own", () => {
    expect(ids(overSea({ type: "up", world: "forest" }))).toEqual(["cloudup"]);
  });

  it("nothing is heard as he comes to it but its snoring, and what is said", () => {
    expect(overSea({ type: "near", world: "forest" })).toEqual([]);
  });
});

describe("whoever comes along", () => {
  const friendsOf = (world: GuestWorld) => passengersOf(world).filter(({ kind }) => kind !== "little");
  const littleOf = (world: GuestWorld) => passengersOf(world).filter(({ kind }) => kind === "little");

  it.each(GUEST_WORLDS)("%s: every friend hops aboard, each a little higher than the last, and says hello in their own voice", (world) => {
    const hops: number[] = [];
    for (const { id: who } of friendsOf(world)) {
      const sounds = overSea({ type: "aboard", world, who });
      const [sound, options] = voiceOf(who);
      expect(ids(sounds), who).toEqual(["cloudhop", sound]);
      expect(sounds[1].rate, who).toBeCloseTo(options?.rate ?? 1, 6);
      // A dozen of them within a few seconds: each softer than when Milo talks to them.
      expect(sounds[1].volume, who).toBeLessThanOrEqual(0.6);
      expect(sounds[1].volume, who).toBeGreaterThanOrEqual(0.35);
      expect(sounds[1].at, who).toBeLessThanOrEqual(150);
      hops.push(sounds[0].rate);
    }
    expect(inOrder(hops)).toBe(true);
    // Few or many: they all come up to the same note.
    expect(hops[0]).toBeCloseTo(up(0), 6);
    expect(hops[hops.length - 1]).toBeCloseTo(up(16), 6);
  });

  it.each(GUEST_WORLDS)("%s: every little one hops on to a wing, and later across to its cloud, and peeps", (world) => {
    const little = littleOf(world);
    for (const type of ["caught", "across"] as const) {
      const hops = little.map(({ id: who }, i) => {
        const event = type === "caught" ? ({ type, world, who, left: little.length - 1 - i } as const) : ({ type, world, who } as const);
        const sounds = overSea(event);
        expect(ids(sounds), who).toEqual(["cloudhop", "peep"]);
        expect(sounds[1].rate, who).toBeCloseTo(voiceOf(who)[1]!.rate!, 6);
        return sounds;
      });
      // They are light: higher than any friend's first hop, and each a little higher than the last.
      expect(hops[0][0].rate).toBeGreaterThan(1.1);
      // Whichever of them he comes to first: they climb by how many are there.
      if (type === "caught") {
        const theOtherWay = [...little].reverse().map(({ id: who }, i) => overSea({ type, world, who, left: little.length - 1 - i })[0].rate);
        expect(theOtherWay).toEqual(hops.map(([hop]) => hop.rate));
      }
      expect(inOrder(hops.map(([hop]) => hop.rate))).toBe(true);
      expect(hops[hops.length - 1][0].rate).toBeGreaterThan(hops[0][0].rate);
    }
    // Whoever is caught is what a child has flown for; five in a second hop across.
    const [caught, across] = [overSea({ type: "caught", world, who: little[0].id, left: 2 }), overSea({ type: "across", world, who: little[0].id })];
    expect(caught[1].volume).toBeGreaterThan(across[1].volume);
  });

  it("everything that sings a note goes with the tunes over the sea and at the party: all of it is in C major", () => {
    /** The note each of them sings when it is played as it is, in semitones above a C. */
    const SINGS: Partial<Record<SfxId, number>> = { chime: 0, cloudhop: 0, softlight: 0, skypuff: 11 };
    const everything: [string, Heard[]][] = GUEST_WORLDS.flatMap((world): [string, Heard[]][] => {
      const aboard = passengersOf(world).filter(({ kind }) => kind !== "little");
      const little = littleOf(world);
      return [
        [`${world} pops`, overSea(...Array.from({ length: snoresOf(world) }, (_, i) => ({ type: "pop", world, snore: i, note: i, left: snoresOf(world) - 1 - i }) as const))],
        [`${world} wakes`, overSea({ type: "wakes", world })],
        [`${world} comes aboard`, overSea(...aboard.map(({ id: who }) => ({ type: "aboard", world, who }) as const))],
        [`${world}'s little ones are caught`, overSea(...little.map(({ id: who }, i) => ({ type: "caught", world, who, left: little.length - 1 - i }) as const))],
        [`${world}'s little ones hop across`, overSea(...little.map(({ id: who }) => ({ type: "across", world, who }) as const))],
        [`${world} comes to the party`, atParty({ type: "comes", world })],
      ];
    });
    everything.push(["the great cloud opens its eyes", overSea({ type: "opens" })], ["everybody leaps to the photograph", atParty({ type: "gather" })]);
    for (let n = 0; n < 12; n++) everything.push([`light ${n}`, atParty({ type: "light", n })]);
    const faults: string[] = [];
    const sung = new Set<SfxId>();
    for (const [when, sounds] of everything) {
      for (const { id, rate } of sounds) {
        const own = SINGS[id];
        if (own === undefined) continue;
        sung.add(id);
        const note = 12 * Math.log2(rate) + own;
        const nearest = Math.round(note);
        if (Math.abs(note - nearest) > 0.01 || ![0, 2, 4, 5, 7, 9, 11].includes(((nearest % 12) + 12) % 12)) faults.push(`${when}: ${id} at ${note.toFixed(2)}`);
      }
    }
    expect(faults).toEqual([]);
    expect([...sung].sort()).toEqual(Object.keys(SINGS).sort());
  });

  it("everybody who is with him cheers as an island is aboard: softly at first, and louder the more there are", () => {
    const loud = [6, 27, 90, 200].map((aboard) => {
      const sounds = overSea({ type: "together", world: "forest", aboard });
      expect(ids(sounds)).toEqual(["hooray"]);
      return sounds[0].volume;
    });
    expect(inOrder(loud)).toBe(true);
    expect(loud[0]).toBeGreaterThan(0.3);
    expect(loud[0]).toBeLessThan(0.65);
    expect(loud[3]).toBeGreaterThan(loud[2] + 0.05);
    expect(loud[3]).toBeLessThanOrEqual(1);
  });

  it("calls him for the little ones, and for the great cloud, as every friend of his calls him", () => {
    expect(ids(overSea({ type: "fetch", world: "forest" }))).toEqual(["callout"]);
    expect(ids(overSea({ type: "great" }))).toEqual(["callout"]);
  });

  it("a skylark goes up once everybody is with him, as it does over the airfield", () => {
    expect(ids(overSea({ type: "everybody" }))).toEqual(["skylark"]);
  });
});

describe("Buttercup over the sea", () => {
  it("loops with her own whoosh, and whoever is with him cheers; while nobody is, nobody does", () => {
    expect(ids(overSea({ type: "loop" } as SeaEvent))).toEqual(["looping"]);
    atSea(["forest", "snow"]);
    const few = overSea({ type: "loop" } as SeaEvent);
    expect(ids(few)).toEqual(["looping", "hooray"]);
    // Over the top.
    expect(few[1].at).toBeGreaterThan(300);
    atSea(GUEST_WORLDS);
    expect(overSea({ type: "loop" } as SeaEvent)[1].volume).toBeGreaterThan(few[1].volume);
  });

  it("waggles, and is turned round and helped along by the wind, with the sounds she has at home", () => {
    expect(ids(overSea({ type: "waggle" }))).toEqual(["swish", "swish"]);
    expect(ids(overSea({ type: "edge" } as SeaEvent))).toEqual(["gust"]);
    const wind = overSea({ type: "wind" });
    expect(ids(wind)).toEqual(["gust"]);
    expect(wind[0].volume).toBeLessThan(1);
  });

  it("hums as she flies, as fast as she goes, and is still while the game is paused, before the veil opens and once it closes", () => {
    const hum = () => setEngine.mock.lastCall?.[0] ?? null;
    const fast = inTheAir({ x: 0, y: 26, z: 0, yaw: 0 });
    atSea([], { plane: { ...fast, speed: 14 } });
    expect(hum()).toEqual(planeHum({ speed: 14, lift: 0 }));
    atSea([], { plane: { ...fast, speed: 9 } });
    expect(hum()).toEqual(planeHum({ speed: 9, lift: 0 }));
    useGameStore.setState({ phase: "paused" });
    expect(hum()).toBeNull();
    useGameStore.setState({ phase: "playing" });
    expect(hum()).not.toBeNull();
    useGameStore.setState({ flight: "party" });
    expect(hum()).toBeNull();
    useGameStore.setState({ flight: null, chapter: { stage: "party", party: newParty(100, false) } });
    expect(hum()).toBeNull();
  });
});

describe("the great cloud", () => {
  it("everybody shouts Hooray, louder and higher every time", () => {
    atSea(GUEST_WORLDS, { phase: "round" });
    const shouts = [1, 2, 3].map((n) => overSea({ type: "cheer", n }));
    for (const shout of shouts) expect(ids(shout)).toEqual(["hooray"]);
    const [volumes, rates] = [shouts.map(([{ volume }]) => volume), shouts.map(([{ rate }]) => rate)];
    expect(volumes[0]).toBeGreaterThan(0.6);
    expect(volumes[2]).toBe(1);
    for (const each of [volumes, rates]) expect(each[0] < each[1] && each[1] < each[2], String(each)).toBe(true);
    expect(rates[2]).toBeLessThan(1.25);
  });

  it("yawns deeper than any other, rings how the airfield's tune begins, and leaves the ground when it is seen to", () => {
    const sounds = overSea({ type: "cheer", n: 3 }, { type: "opens" });
    const [yawn] = only(sounds, "cloudyawn");
    expect(yawn.rate).toBeLessThan(0.85);
    // Not over the Hooray that has woken it.
    expect(yawn.at).toBeGreaterThanOrEqual(200);
    expect(only(sounds, "chime").map(({ rate }) => Math.round(12 * Math.log2(rate)))).toEqual([...MOTIFS.airfield]);
    const [rises] = only(sounds, "cloudup");
    expect(rises.at).toBe(RESCUE.great.leaves * 1000);
    expect(rises.rate).toBeLessThan(1);
    expect(sounds).toHaveLength(3 + MOTIFS.airfield.length);
  });

  it("the party begins behind a cloud: the balloon's own whoosh is all there is", () => {
    expect(overSea({ type: "party" })).toEqual([]);
  });
});

describe("the snoring", () => {
  /** What is heard of the snoring in so many seconds beside a cloud, that many metres from the middle of its island. */
  function snoring(world: WorldId, far: number, seconds = 24, { fps = 30, home = [] as GuestWorld[], over = {} as Partial<SeaState> } = {}): (Heard & { now: number })[] {
    const islet = isletOf(world);
    const plane = inTheAir({ x: islet.x + (islet.x >= 0 ? far : -far), y: 14, z: islet.z, yaw: 0 });
    const start = { ...newSea(home, 100), ...over, plane };
    const told: (Heard & { now: number })[] = [];
    for (let i = 0; i <= seconds * fps; i++) {
      const now = 100 + i / fps;
      const sounds = listen(() => useGameStore.setState({ chapter: { stage: "sea", sea: { ...start, now } } }), 0);
      told.push(...sounds.map((sound) => ({ ...sound, now })));
    }
    return told;
  }

  it.each(GUEST_WORLDS)("%s: is heard as its cloud is seen to breathe: in as it swells, and out as it sinks", (world) => {
    const told = snoring(world, 35);
    expect(told.length).toBeGreaterThanOrEqual(9);
    told.forEach(({ id, now, rate }, i) => {
      expect(["snoreIn", "snoreOut"]).toContain(id);
      if (i > 0) expect(id).not.toBe(told[i - 1].id);
      expect(rate).toBe(1);
      const [was, is, then] = [risen(world, now - 0.3), risen(world, now), risen(world, now + 0.3)];
      if (id === "snoreIn") expect(is < was && is < then, `${now}`).toBe(true);
      else expect(is > was && is > then, `${now}`).toBe(true);
    });
  });

  it("the great cloud's is slower and deeper than any other's", () => {
    const told = snoring("airfield", 50, 24);
    expect(told.length).toBeGreaterThanOrEqual(7);
    for (const { rate, id, now } of told) {
      expect(rate).toBeLessThan(0.85);
      expect(Math.abs(risen("airfield", now))).toBeGreaterThan(0.95);
      expect(Math.sign(risen("airfield", now))).toBe(id === "snoreIn" ? -1 : 1);
    }
  });

  it("gets louder as he comes nearer, and is not heard from far off", () => {
    const loud = [30, 55, 80, 100].map((far) => {
      const told = snoring("castle", far, 9);
      expect(told.length, `${far} m`).toBeGreaterThan(2);
      return told[0].volume;
    });
    expect(inOrder([...loud].reverse())).toBe(true);
    expect(loud[0]).toBeGreaterThan(0.9);
    expect(loud[3]).toBeLessThan(0.15);
    // Out beyond the last ring, a long way from everybody.
    expect(snoring("castle", 170, 9)).toEqual([]);
  });

  it("of the great cloud is heard from further off than of any other", () => {
    expect(snoring("castle", 115, 9)).toEqual([]);
    expect(snoring("airfield", 115, 12, { home: [...GUEST_WORLDS] }).length).toBeGreaterThan(2);
  });

  it("begins with a whole breath, and not in the middle of one: as he sets out, and as a show is over", () => {
    const islet = isletOf("forest");
    const plane = inTheAir({ x: islet.x + 35, y: 14, z: islet.z, yaw: 0 });
    // In the middle of a breath in, and then always as far on in the next one out or in.
    let middle = 100;
    while (!(Math.abs(risen("forest", middle)) < 0.05 && risen("forest", middle + 0.1) > risen("forest", middle))) middle += 0.01;
    const at = (halves: number): SeaState => ({ ...newSea([], 100), plane, now: middle + (halves * BREATH.time) / 2 });
    const sleepers = new Sleepers();
    const heardAt = (sea: SeaState | null) => sleepers.step(sea).map(([id]) => id);
    expect(heardAt(at(0))).toEqual([]);
    expect(heardAt(at(1))).toEqual(["snoreOut"]);
    expect(heardAt(at(1.1))).toEqual([]);
    expect(heardAt(at(2))).toEqual(["snoreIn"]);
    expect(heardAt(null)).toEqual([]);
    expect(heardAt(at(5))).toEqual([]);
    expect(heardAt(at(6))).toEqual(["snoreIn"]);
  });

  it("is the nearest sleeping cloud's alone, and a cloud that was woken up does not snore", () => {
    const [world, next] = GUEST_WORLDS;
    expect(snoring(world, 35, 9, { home: [world] }).every(({ volume }) => volume < 0.3)).toBe(true);
    const all = snoring(next, 40, 9);
    expect(all.length).toBeLessThanOrEqual(5);
  });

  it("is still while a cloud wakes up, and while everybody hops aboard", () => {
    for (const kind of ["waking", "joining", "parade"] as const) expect(snoring("forest", 35, 9, { over: { show: { kind, world: "snow", since: 100, until: 200, turn: 1 } } })).toEqual([]);
    expect(snoring("airfield", 50, 9, { home: [...GUEST_WORLDS], over: { phase: "opening", since: 100 } })).toEqual([]);
    expect(snoring("airfield", 50, 9, { home: [...GUEST_WORLDS], over: { phase: "round", since: 100 } }).length).toBeGreaterThan(2);
  });

  it("is the same however many pictures are drawn, and there is no burst of it after a long moment", () => {
    const counts = [12, 30, 60, 144].map((fps) => snoring("moon", 35, 22, { fps }).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    // The clock has gone on for a minute between two pictures.
    snoring("moon", 35, 3);
    const { chapter } = game();
    if (chapter?.stage !== "sea") throw new Error("not at sea");
    expect(listen(() => useGameStore.setState({ chapter: { stage: "sea", sea: { ...chapter.sea, now: chapter.sea.now + 60 } } }), 0).length).toBeLessThanOrEqual(1);
  });

  it("is not heard on an island, at the party, or while the game is paused", () => {
    snoring("forest", 35, 3);
    useGameStore.setState({ phase: "paused" });
    expect(snoring("forest", 35, 9)).toEqual([]);
    useGameStore.setState({ phase: "playing" });
    expect(listen(() => useGameStore.setState({ chapter: { stage: "party", party: newParty(100, false) } }))).toEqual([]);
    expect(listen(() => useGameStore.setState({ chapter: null }))).toEqual([]);
  });
});

describe("the party", () => {
  beforeEach(() => useGameStore.setState({ chapter: { stage: "party", party: { ...newParty(100, false), came: Object.fromEntries(GUEST_WORLDS.map((world) => [world, 1])) as Record<GuestWorld, number> } } }));

  it("one cloud after another comes down with a soft puff, and all of them together are a little tune that goes up", () => {
    const notes = COMING.map((world) => {
      const sounds = atParty({ type: "comes", world });
      expect(ids(sounds)).toEqual(["skypuff"]);
      expect(sounds[0].volume).toBeLessThanOrEqual(0.7);
      // It sings a B at its own speed: so many semitones above the C.
      return Math.round(12 * Math.log2(sounds[0].rate)) - 1;
    });
    expect(notes).toHaveLength(18);
    for (const note of notes) expect([0, 2, 4, 5, 7, 9, 11]).toContain(((note % 12) + 12) % 12);
    // Three by three it climbs, and it ends on the C, higher than it began.
    for (let i = 3; i < 18; i += 3) expect(notes[i]).toBeGreaterThan(notes[i - 3]);
    expect(((notes[17] % 12) + 12) % 12).toBe(0);
    expect(notes[17]).toBe(Math.max(...notes));
    expect(notes[17] - notes[0]).toBeLessThanOrEqual(24);
  });

  it("everybody cheers when all are there, and at the photograph", () => {
    expect(ids(atParty({ type: "all-here" }))).toEqual(["hooray"]);
    const first = atParty({ type: "click", n: 1 });
    expect(ids(first)).toEqual(["camera"]);
    const second = atParty({ type: "click", n: 2 });
    expect(ids(second)).toEqual(["camera", "hooray"]);
    expect(second[1].at).toBeGreaterThan(150);
  });

  it("everybody says hello in their own voice, as loud as when Milo talks to them", () => {
    for (const { id: who } of EVERYBODY) {
      const [id, options] = voiceOf(who);
      expect(atParty({ type: "hello", who }), who).toEqual([{ id, rate: options?.rate ?? 1, volume: 1, at: 0 }]);
    }
  });

  it("Quinn calls as quokkas do; where Milo is missing, and where the star is, is called out", () => {
    expect(ids(atParty({ type: "calls" }))).toEqual(["skippity"]);
    expect(ids(atParty({ type: "smile" }))).toEqual(["skippity"]);
    expect(ids(atParty({ type: "missing" }))).toEqual(["callout"]);
    const again = atParty({ type: "reminds" });
    expect(ids(again)).toEqual(["callout"]);
    expect(again[0].volume).toBeLessThan(1);
    expect(ids(atParty({ type: "fetched" }))).toEqual(["jump"]);
  });

  it("everybody leaps to their place, one after another and higher and higher", () => {
    const leaps = atParty({ type: "gather" });
    expect(leaps.length).toBeGreaterThanOrEqual(4);
    expect(new Set(ids(leaps))).toEqual(new Set(["cloudhop"]));
    expect(inOrder(leaps.map(({ rate }) => rate)) && inOrder(leaps.map(({ at }) => at))).toBe(true);
    // One is heard after another, and all of them before he has his own place.
    leaps.forEach(({ at }, i) => i > 0 && expect(at - leaps[i - 1].at).toBeGreaterThanOrEqual(80));
    expect(leaps[leaps.length - 1].at).toBeLessThan(1500);
  });

  it("a guest who still waits to say who they are leaves the voice to the storybook when that is opened", () => {
    useGameStore.setState({ chapter: { stage: "party", party: { ...newParty(100, false), near: "olive" } } });
    gameEvents.emit("say", { text: "This is said for a while, so whoever wants to say who they are has to wait for it." });
    gameEvents.emit("party-event", { type: "hello", who: "olive" });
    speak.mockClear();
    useGameStore.setState({ panel: "storybook" });
    vi.advanceTimersByTime(60_000);
    expect(speak.mock.calls).toEqual([]);
    useGameStore.setState({ panel: null });
  });

  it("the soft lights open with a whisper, no two after one another alike", () => {
    const lights = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => atParty({ type: "light", n }));
    for (const light of lights) {
      expect(ids(light)).toEqual(["softlight"]);
      expect(light[0].volume).toBeLessThanOrEqual(1);
      expect(light[0].rate).toBeGreaterThan(0.6);
      expect(light[0].rate).toBeLessThan(1.7);
    }
    lights.forEach(([{ rate }], i) => i > 0 && expect(rate).not.toBe(lights[i - 1][0].rate));
  });

  it("the end has a tune of its own", () => {
    expect(ids(atParty({ type: "end" }))).toEqual(["theend"]);
    expect(atParty({ type: "place", x: 0, y: 0, z: 0, yaw: 0 })).toEqual([]);
  });

  it("when Milo hops everybody hops, and many small feet are heard to land; with nobody there yet, and on every island, only his own hop", () => {
    const hop = () => listen(() => gameEvents.emit("jump", {}));
    const all = hop();
    expect(ids(all)).toEqual(["jump", "manyfeet"]);
    // The hop runs out through the crowd from where he is: after his own, and before he is down again.
    expect(all[1].at).toBeGreaterThanOrEqual(150);
    expect(all[1].at).toBeLessThanOrEqual(700);
    useGameStore.setState({ chapter: { stage: "party", party: newParty(100, false) } });
    expect(ids(hop())).toEqual(["jump"]);
    useGameStore.setState({ chapter: null });
    expect(ids(hop())).toEqual(["jump"]);
  });

  it("somebody whose name is pressed on the last card is heard, and their name is read", () => {
    const [olive] = passengersOf("forest");
    const sounds = listen(() => gameEvents.emit("name-read", { who: olive.id, line: "I am Olive!" }));
    expect(ids(sounds)).toEqual(["hoot"]);
    expect(speak.mock.lastCall).toEqual(["I am Olive!"]);
  });
});

describe("Friendship Field", () => {
  const inC = (note: number) => [0, 2, 4, 5, 7, 9, 11].includes(((note % 12) + 12) % 12);
  /** How many semitones higher or lower than it was made a sound is played. */
  const semitones = ({ rate }: Heard) => 12 * Math.log2(rate);
  const field = (over: Partial<FieldState> = {}) => useGameStore.setState({ chapter: { stage: "field", field: { ...newField(100, 0, false), stage: "together", ...over } } });
  const came = (...worlds: WorldId[]) => Object.fromEntries(WORLD_IDS.map((world) => [world, worlds.includes(world) ? 101 : null])) as FieldState["came"];
  const calls = (call: Extract<FieldEvent, { type: "calls" }>["call"]) => atField({ type: "calls", call });
  const SHAPES = ["heart", "star", "smile", "dance"] as const;

  beforeEach(() => {
    useProgressStore.setState({ world: "airfield" });
    field({ came: came(...WORLD_IDS) });
  });

  it.each([
    ["in the order of the islands", [...WORLD_IDS]],
    ["in any other order, when some are ready sooner than others", [...WORLD_IDS].reverse()],
  ])("one family after another comes running, %s: each is heard in the voice of one of its own, and all of them are a little tune that climbs home", (_, order) => {
    const notes = order.map((world, i) => {
      field({ came: came(...order.slice(0, i + 1)) });
      const sounds = atField({ type: "comes", world });
      expect(sounds, world).toHaveLength(2);
      const [hop, hello] = sounds;
      expect(hop.id).toBe("cloudhop");
      const voices = [...EVERYBODY, ...HOSTS].filter((one) => one.world === world && one.kind !== "little").map(({ id }) => voiceOf(id)[0]);
      expect(voices, world).toContain(hello.id);
      // Nineteen of them within eight seconds, while more and more feet are heard: softer than when Milo talks to them.
      expect(hello.volume).toBeLessThanOrEqual(0.5);
      expect(hello.at).toBeLessThan(200);
      return Math.round(semitones(hop));
    });
    expect(notes.filter((note) => !inC(note))).toEqual([]);
    expect(((notes[18] % 12) + 12) % 12).toBe(0);
    expect(notes[18]).toBe(Math.max(...notes));
    expect(notes[18] - notes[0]).toBeGreaterThanOrEqual(12);
    expect(notes[18] - notes[0]).toBeLessThanOrEqual(31);
    for (let i = 4; i < 19; i++) expect(Math.max(...notes.slice(i - 3, i + 1))).toBeGreaterThanOrEqual(Math.max(...notes.slice(0, i - 3)));
  });

  it("everybody cheers when all are there", () => {
    const all = atField({ type: "all-here" });
    expect(ids(all)).toEqual(["hooray"]);
    expect(all[0].volume).toBeGreaterThan(0.9);
    expect(all[0].volume).toBeLessThanOrEqual(1);
  });

  it("whoever he stands beside, or taps, says hello in their own voice", () => {
    for (const { id: who } of [...EVERYBODY, ...HOSTS]) {
      const [id, options] = voiceOf(who);
      expect(atField({ type: "hello", who }), who).toEqual([{ id, rate: options?.rate ?? 1, volume: 1, at: 0 }]);
    }
  });

  it("at Hooray everybody cheers, and hops three times: their feet are heard as they come down", () => {
    const [cheers, ...lands] = calls("hooray");
    expect(cheers).toMatchObject({ id: "hooray", at: 0 });
    expect(ids(lands)).toEqual(["manyfeet", "manyfeet", "manyfeet"]);
    // Three hops of a bit more than half a second, and each a little softer.
    lands.forEach(({ at, volume }, i) => {
      expect(Math.abs(at - 560 * (i + 1))).toBeLessThan(140);
      if (i > 0) expect(volume).toBeLessThan(lands[i - 1].volume);
    });
    // While only some of them are there, it is a smaller cheer.
    field({ came: came("forest", "snow") });
    expect(calls("hooray")[0].volume).toBeLessThan(0.8 * cheers.volume);
  });

  it("he whistles for a line, for a shape, and for all together again, and each can be told from the others", () => {
    const [line, together] = [calls("line"), calls("together")];
    expect(ids(line)).toEqual(["followcall"]);
    expect(ids(together)).toEqual(["followcall"]);
    // Come after me: up. Come round me: lower.
    expect(together[0].rate).toBeLessThan(line[0].rate);
    for (const shape of SHAPES) {
      const [whistles, ...hops] = calls(shape);
      expect(whistles, shape).toMatchObject({ id: "followcall", rate: line[0].rate, at: 0 });
      // They hop to their places, one after another and higher and higher, once he has whistled.
      expect(new Set(ids(hops)), shape).toEqual(new Set(["cloudhop"]));
      expect(hops.length).toBeGreaterThanOrEqual(4);
      expect(hops[0].at).toBeGreaterThanOrEqual(300);
      hops.slice(1).forEach((hop, i) => {
        expect(hop.rate).toBeGreaterThan(hops[i].rate);
        expect(hop.at - hops[i].at).toBeGreaterThanOrEqual(80);
      });
      expect(hops[hops.length - 1].at).toBeLessThan(2000);
    }
  });

  it("for a hug nobody whistles: they come close, and it is a long soft aww", () => {
    const hug = calls("hug");
    expect(ids(hug)).toEqual(["aww"]);
    expect(hug[0].at).toBeLessThan(700);
  });

  it("the flowers ring the islands' own tunes as they open, one note after another and one island after another", () => {
    const all = WORLD_IDS.flatMap((world) => MOTIFS[world]);
    const notes = Array.from({ length: all.length + 5 }, (_, i) => atField({ type: "blooms", n: i + 1 }));
    for (const sounds of notes) {
      expect(ids(sounds)).toEqual(["bluebell"]);
      // They ring all the while he runs: under everything else.
      expect(sounds[0].volume).toBeLessThanOrEqual(0.6);
    }
    expect(notes.map(([one]) => Math.round(semitones(one)))).toEqual([...all, ...all.slice(0, 5)]);
  });

  it("the rest of a picture opens in one long run up, and is cheered once it can be seen", () => {
    const paints = atField({ type: "paints", n: 0 });
    expect(new Set(ids(paints))).toEqual(new Set(["bluebell"]));
    expect(paints.length).toBeGreaterThanOrEqual(8);
    paints.slice(1).forEach((one, i) => {
      expect(one.rate).toBeGreaterThan(paints[i].rate);
      expect(one.at).toBeGreaterThan(paints[i].at);
      expect(one.volume).toBeGreaterThanOrEqual(paints[i].volume);
    });
    // While the camera goes up, and no longer.
    expect(paints[paints.length - 1].at).toBeGreaterThan(1200);
    expect(paints[paints.length - 1].at).toBeLessThan(TOGETHER.rises * 1000 - 300);
    const picture = atField({ type: "picture", n: 0 });
    expect(only(picture, "hooray")).toHaveLength(1);
    const bells = only(picture, "chime").map((one) => Math.round(semitones(one)));
    expect(bells.length).toBeGreaterThanOrEqual(3);
    expect(inOrder(bells)).toBe(true);
  });

  it("goes up with a long soft breath of air, comes down with the wind, and the buds close with a run down", () => {
    expect(ids(atField({ type: "up" }))).toEqual(["cloudup"]);
    const down = atField({ type: "down" });
    expect(ids(down)).toEqual(["gust"]);
    expect(down[0].volume).toBeLessThanOrEqual(0.5);
    const buds = atField({ type: "buds", n: 1 });
    expect(new Set(ids(buds))).toEqual(new Set(["bluebell"]));
    expect(inOrder(buds.map(({ rate }) => -rate))).toBe(true);
    expect(buds.length).toBeGreaterThanOrEqual(4);
  });

  it("what is only told has no sound of its own", () => {
    expect(atField({ type: "flowers", n: 1 }, { type: "flowers", n: 2 }, { type: "follows" }, { type: "waits", call: "hug" })).toEqual([]);
  });

  it("everything that sings a note goes with the tune of the field: all of it is in C major", () => {
    /** The note each of them sings when it is played as it is, in semitones above a C; and two that are whole chords of C, and are played as they are. */
    const SINGS: Partial<Record<SfxId, number>> = { chime: 0, cloudhop: 0, bluebell: 0, followcall: 0, aww: 0, cloudup: 0 };
    const everything: [string, Heard[]][] = [
      ...WORLD_IDS.map((world, i): [string, Heard[]] => {
        field({ came: came(...WORLD_IDS.slice(0, i + 1)) });
        return [`${world} comes`, atField({ type: "comes", world })];
      }),
      ...(["hooray", "line", "together", "hug", ...SHAPES] as const).map((call): [string, Heard[]] => [call, calls(call)]),
      ...Array.from({ length: 110 }, (_, n): [string, Heard[]] => [`flower ${n}`, atField({ type: "blooms", n })]),
      ["paints", atField({ type: "paints", n: 0 })],
      ["picture", atField({ type: "picture", n: 0 })],
      ["buds", atField({ type: "buds", n: 0 })],
      ["up", atField({ type: "up" })],
      ["dozes", atField({ type: "dozes" })],
      ["wakes", atField({ type: "wakes" })],
    ];
    const faults: string[] = [];
    const sung = new Set<SfxId>();
    for (const [when, sounds] of everything) {
      for (const one of sounds) {
        const own = SINGS[one.id];
        if (own === undefined) continue;
        sung.add(one.id);
        const note = semitones(one) + own;
        if (Math.abs(note - Math.round(note)) > 0.01 || !inC(Math.round(note))) faults.push(`${when}: ${one.id} at ${note.toFixed(2)}`);
        if ((one.id === "aww" || one.id === "cloudup") && one.rate !== 1) faults.push(`${when}: ${one.id} is a chord`);
      }
    }
    expect(faults).toEqual([]);
    expect([...sung].sort()).toEqual(Object.keys(SINGS).sort());
  });

  it("when Milo hops everybody hops, and many small feet are heard to land; with nobody there yet only his own hop", () => {
    const hop = () => listen(() => gameEvents.emit("jump", {}));
    expect(ids(hop())).toEqual(["jump", "manyfeet"]);
    field({ came: came() });
    expect(ids(hop())).toEqual(["jump"]);
  });

  describe("their naps", () => {
    const asleep = (dozes: number | null, now: number): FieldState => ({ ...newField(100, 0, false), stage: "together", now, dozes });
    /** What is heard of their breathing, picture by picture. */
    function breathes(seconds: number, fps: number, dozes: number | null = 200): { at: number; id: SfxId; volume: number }[] {
      const naps = new Naps();
      const all: { at: number; id: SfxId; volume: number }[] = [];
      for (let i = 0; i <= seconds * fps; i++) for (const [id, options] of naps.step(asleep(dozes, 200 + i / fps))) all.push({ at: i / fps, id, volume: options?.volume ?? 1 });
      return all;
    }

    it("begin with a yawn here and a yawn there, and end with a small one and three bells", () => {
      const dozes = atField({ type: "dozes" });
      expect(new Set(ids(dozes))).toEqual(new Set(["yawn"]));
      expect(dozes.length).toBeGreaterThanOrEqual(2);
      expect(new Set(dozes.map(({ rate }) => rate)).size).toBe(dozes.length);
      for (const { volume } of dozes) expect(volume).toBeLessThanOrEqual(0.6);
      const wakes = atField({ type: "wakes" });
      expect(only(wakes, "bluebell").length).toBeGreaterThanOrEqual(3);
      expect(inOrder(only(wakes, "bluebell").map(({ rate }) => rate))).toBe(true);
    });

    it("all of them are heard to breathe, softly, in and out, for as long as they sleep", () => {
      const heard = breathes(40, 60);
      expect(heard.length).toBeGreaterThanOrEqual(14);
      expect(heard.length).toBeLessThanOrEqual(26);
      heard.forEach(({ id, volume }, i) => {
        expect(id).toBe(i % 2 ? "snoreOut" : "snoreIn");
        expect(volume).toBeLessThanOrEqual(0.4);
      });
      // Not before most of them have dozed off, and softly at first.
      expect(heard[0].at).toBeGreaterThan(1.5);
      expect(heard[0].volume).toBeLessThan(heard[6].volume);
      const long = heard.slice(1).map(({ at }, i) => at - heard[i].at);
      for (const half of long) expect(Math.abs(half - long[0])).toBeLessThan(0.05);
    });

    it("sound the same however many pictures are drawn, and there is no burst of them after a long moment", () => {
      const [often, seldom] = [breathes(30, 144), breathes(30, 12)];
      expect(seldom.map(({ id }) => id)).toEqual(often.map(({ id }) => id));
      seldom.forEach(({ at }, i) => expect(Math.abs(at - often[i].at)).toBeLessThan(0.1));
      const naps = new Naps();
      naps.step(asleep(200, 210));
      expect(naps.step(asleep(200, 250)).length).toBeLessThanOrEqual(1);
    });

    it("are not heard while they are awake, nor anywhere else", () => {
      expect(breathes(30, 30, null)).toEqual([]);
      const naps = new Naps();
      expect(naps.step(null)).toEqual([]);
      // A nap after a nap begins as softly as the first.
      for (let i = 0; i < 600; i++) naps.step(asleep(200, 200 + i / 20));
      naps.step(asleep(null, 230));
      const again: number[] = [];
      for (let i = 0; i < 200; i++) for (const [, options] of naps.step(asleep(260, 260 + i / 20))) again.push(options?.volume ?? 1);
      expect(again[0]).toBeCloseTo(breathes(20, 20)[0].volume, 6);
    });

    it("are heard in the game itself, and wait while it is paused", () => {
      const naps = (from: number, seconds: number, phase: "playing" | "paused" = "playing") =>
        listen(() => {
          for (let i = 0; i < seconds * 20; i++) useGameStore.setState({ phase, chapter: { stage: "field", field: asleep(200, from + (phase === "playing" ? i / 20 : 0)) } });
        });
      expect(ids(naps(200, 12)).length).toBeGreaterThanOrEqual(4);
      expect(naps(212, 12, "paused")).toEqual([]);
    });
  });

  describe("everybody's feet", () => {
    it("patter the louder the more of them run, and the quicker the faster they go", () => {
      const [one, half, all] = [0.05, 0.5, 1].map((many) => feetSound({ many, pace: 6.4 })!);
      for (const sound of [one, half, all]) expect(sound.id).toBe("engine-feet");
      expect(one.volume).toBeGreaterThanOrEqual(0.1);
      expect(half.volume).toBeGreaterThan(one.volume + 0.2);
      expect(all.volume).toBeGreaterThan(half.volume + 0.1);
      expect(all.volume).toBeLessThanOrEqual(1);
      const [walks, runs, hurries] = [3.6, 6.4, 12].map((pace) => feetSound({ many: 1, pace })!.rate);
      expect(walks).toBeLessThan(runs);
      expect(runs).toBeLessThan(hurries);
      expect(walks).toBeGreaterThanOrEqual(0.7);
      expect(hurries).toBeLessThanOrEqual(1.4);
      expect(runs).toBeCloseTo(1, 1);
    });

    it("are not heard while everybody stands", () => {
      expect(feetSound({ many: 0, pace: 0 })).toBeNull();
      expect(feetSound({ many: 0.005, pace: 2 })).toBeNull();
    });

    it("are heard in the game as he runs and they run after him, stop when they stand, and with the pause and the field", () => {
      const milo = { x: 20, y: 0, z: 20, yaw: 0 };
      const crowd = everybodyRound(milo);
      runtime.field = { crowd } as unknown as NonNullable<typeof runtime.field>;
      let now = 0;
      const goes = (seconds: number, speed: number) => {
        for (let i = 0; i < seconds * 60; i++) {
          now += 1 / 60;
          milo.z += speed / 60;
          crowd.go({ ...NOTHING_GOES_ON, now }, milo, 1 / 60);
          field({ came: came(...WORLD_IDS), now });
        }
      };
      setEngine.mockClear();
      goes(1, 0);
      expect(setEngine.mock.calls.filter(([sound]) => sound !== null)).toEqual([]);
      goes(3, 6.4);
      const runs = setEngine.mock.lastCall![0]!;
      expect(runs.id).toBe("engine-feet");
      expect(runs.volume).toBeGreaterThan(0.8);
      // It swells: told again only when it can be heard to be another.
      expect(setEngine.mock.calls.length).toBeGreaterThan(5);
      expect(setEngine.mock.calls.length).toBeLessThan(90);
      useGameStore.setState({ phase: "paused" });
      expect(setEngine.mock.lastCall).toEqual([null]);
      useGameStore.setState({ phase: "playing" });
      expect(setEngine.mock.lastCall![0]).toMatchObject({ id: "engine-feet" });
      goes(5, 0);
      expect(setEngine.mock.lastCall).toEqual([null]);
      goes(2, 6.4);
      useGameStore.setState({ chapter: null });
      expect(setEngine.mock.lastCall).toEqual([null]);
      runtime.field = null;
    });
  });
});

describe("everything that happens in the last chapter", () => {
  it("has its sound among the game's own, and none is there for nothing", () => {
    const [olive, , , pip] = passengersOf("forest").map(({ id }) => id);
    atSea(["snow"]);
    const sea: SeaEvent[] = [
      { type: "pop", world: "forest", snore: 0, note: 0, left: 0 },
      { type: "wakes", world: "forest" },
      { type: "up", world: "forest" },
      { type: "aboard", world: "forest", who: olive },
      { type: "caught", world: "forest", who: pip, left: 0 },
      { type: "loop" } as SeaEvent,
      { type: "opens" },
    ];
    const used = new Set(ids(overSea(...sea)));
    useGameStore.setState({ chapter: { stage: "party", party: newParty(100, false) } });
    for (const id of ids(atParty({ type: "light", n: 1 }, { type: "end" }, { type: "gather" }))) used.add(id);
    useGameStore.setState({ chapter: { stage: "field", field: newField(100, 0, false) } });
    for (const id of ids(atField({ type: "blooms", n: 1 }, { type: "calls", call: "line" }, { type: "calls", call: "hug" }))) used.add(id);
    for (const id of used) expect(SFX_IDS, id).toContain(id);
    for (const id of ["cloudyawn", "cloudup", "cloudhop", "hooray", "softlight", "theend", "bluebell", "followcall", "aww"] as SfxId[]) expect(used, id).toContain(id);
  });
});

describe("as the balloon takes him to the sea or the party", () => {
  it("it is heard, and nothing any more that was still to come where he was", () => {
    atSea(["snow"]);
    const sounds = listen(() => {
      gameEvents.emit("sea-event", { type: "wakes", world: "forest" });
      vi.advanceTimersByTime(100);
      gameEvents.emit("chapter", { stage: "party", again: false });
    });
    expect(ids(sounds)).toEqual(["whoosh"]);
  });

  it("it is heard once: he was seen to lift off, and that was the whoosh", () => {
    atSea(["snow"]);
    const sounds = listen(() => {
      gameEvents.emit("balloon-ride", { moment: "lifts" });
      gameEvents.emit("chapter", { stage: "party", again: false });
    });
    expect(ids(sounds)).toEqual(["whoosh"]);
  });
});

describe("the tunes of the last chapter", () => {
  const tunes = () => setMusic.mock.calls.map(([tune]) => tune);
  /** As the balloon flies: he is told to go, the veil closes, and the world is changed. */
  function goes(to: WorldId | "sea" | "party" | "field", world: WorldId): void {
    useGameStore.setState({ flight: to });
    if (world !== useProgressStore.getState().world) useProgressStore.setState({ world });
    useGameStore.setState({ chapter: to === "sea" ? { stage: to, sea: newSea([], runtime.time) } : to === "party" ? { stage: to, party: newParty(runtime.time, false) } : to === "field" ? { stage: to, field: newField(runtime.time, 0, false) } : null });
    useGameStore.setState({ flight: null });
  }

  beforeEach(() => {
    useGameStore.setState({ chapter: null });
    setMusic.mockClear();
  });

  it("are a lullaby over the sea and a dance at the party, and the airfield has its own back afterwards", () => {
    goes("sea", "airfield");
    expect(tunes()).toEqual(["music-sea"]);
    goes("party", "airfield");
    expect(tunes()).toEqual(["music-sea", "music-party"]);
    goes("airfield", "airfield");
    expect(tunes().slice(2)).toEqual(["music-airfield"]);
  });

  it("and follow the leader in Friendship Field", () => {
    goes("party", "airfield");
    goes("field", "airfield");
    expect(tunes()).toEqual(["music-party", "music-field"]);
    goes("airfield", "airfield");
    expect(tunes().slice(2)).toEqual(["music-airfield"]);
  });

  it("begin at once also when he comes from far away: nobody has to read the airfield's tune first", () => {
    useProgressStore.setState({ world: "castle" });
    setMusic.mockClear();
    goes("sea", "airfield");
    expect(new Set(tunes())).toEqual(new Set(["music-sea"]));
    setMusic.mockClear();
    goes("reef", "reef");
    expect(new Set(tunes())).toEqual(new Set(["music-reef"]));
  });

  it("go on without a break however often the sea or the party changes", () => {
    goes("sea", "airfield");
    setMusic.mockClear();
    for (let i = 0; i < 5; i++) atSea([], { now: 100 + i });
    expect(setMusic).not.toHaveBeenCalled();
  });

  it("stop with the chapter when he goes to the title screen, which shows the airfield", () => {
    goes("sea", "airfield");
    useGameStore.setState({ chapter: null, phase: "menu" });
    expect(tunes().pop()).toBe("music-airfield");
    // Whoever starts the game there finds the tune of where he is.
    disconnect();
    goes("party", "airfield");
    setMusic.mockClear();
    disconnect = connectAudio();
    expect(tunes()).toEqual(["music-party"]);
    expect(PARTY_START.y).toBeCloseTo(1.6, 6);
  });
});
