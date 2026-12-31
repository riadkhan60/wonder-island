/** What is said and shown in the last chapter: over the sea, at the party, in Friendship Field, and by the friends of the airfield. */
import { describe, expect, it } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { npcDialog, npcMood, type DialogScript } from "@/game/logic/dialogs";
import { numberWord } from "@/game/logic/narration";
import { bringHome, createProgress, followMilo, takePhotograph } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";
import { ace, fly, halting, held, ofType, wild } from "@/test/bigRescue";
import { invitedProgress } from "@/test/invited";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS, passengersOf } from "./cast";
import { TOGETHER, callAll, lookFromAbove, newField, sowAgain, tickField, type CallName, type FieldEvent, type FieldState } from "./field";
import { FIELD_START } from "./fieldPlaces";
import { PICTURES } from "./flowerPictures";
import { COMING, PARTY, askForPhoto, closeAlbum, newParty, tickParty, type PartyEvent, type PartyState } from "./party";
import { STAR } from "./photo";
import { RESCUE, newSea, underWay, type SeaEvent, type SeaState } from "./rescue";
import { LANDMARKS } from "./sea";
import { littleOnesOf } from "./adrift";
import {
  LAMBS,
  fieldByTheWay,
  fieldWelcome,
  fieldWords,
  nameWords,
  partyByTheWay,
  partyMood,
  partyScript,
  partyWelcome,
  partyWords,
  seaByTheWay,
  seaHow,
  seaWelcome,
  seaWords,
  sukisScript,
} from "./words";

/** Words that would frighten, blame or hurry somebody. */
const NEVER = /\b(wrong|fail\w*|lose|lost|bad|not|missed|mistake|oops|last place|win|won|winner|prize|crash\w*|fall|falls|falling|fell|hit|hits|shoot\w*|shot|bomb\w*|drop\w*|fire\w*|danger\w*|safe\w*|alarm|emergency|scary|hurry|quick\w*|late|slow|slowest|alone|afraid|cold|cry\w*|dark\w*|storm\w*)\b/i;
const INVITED = invitedProgress();
const HOME = GUEST_WORLDS.reduce(bringHome, INVITED);
const DONE = takePhotograph(HOME);
/** They have all run after him in Friendship Field. */
const FOLLOWED = followMilo(DONE);
/** With so many islands fetched. */
const home = (n: number) => GUEST_WORLDS.slice(0, n).reduce(bringHome, INVITED);

/** Every kind of thing that happens over the sea and at the party, and whether there are words for it. A new kind does not pass the type check until it is here. */
const SEA: Record<SeaEvent["type"], boolean> = {
  near: true,
  pop: true,
  wakes: true,
  up: false,
  fetch: true,
  aboard: true,
  caught: true,
  across: false,
  together: true,
  everybody: true,
  wind: true,
  great: true,
  cheer: true,
  opens: true,
  party: false,
  loop: true,
  waggle: true,
  edge: true,
};
const PARTY_EVENTS: Record<PartyEvent["type"], boolean> = {
  comes: false,
  "all-here": true,
  hello: true,
  calls: true,
  gather: true,
  last: true,
  click: true,
  missing: true,
  reminds: true,
  fetched: true,
  smile: true,
  end: true,
  place: false,
  light: false,
};

const FIELD_EVENTS: Record<FieldEvent["type"], boolean> = {
  comes: false,
  "all-here": true,
  hello: true,
  calls: true,
  waits: true,
  dozes: true,
  wakes: true,
  flowers: true,
  // A note of the flowers is only heard, and for a sticker there is its card.
  blooms: false,
  follows: false,
  up: true,
  down: false,
  paints: true,
  picture: true,
  buds: true,
};

/** What has no words of its own though others like it have: the last snore wakes the cloud and the last Hooray the great one, and that is told in the same moment. Of the friends who hop aboard one after another only the first is asked to. */
function goesWithout(event: SeaEvent): boolean {
  if (event.type === "aboard") return event.who !== passengersOf(event.world)[0].id;
  return (event.type === "pop" && event.left === 0) || (event.type === "cheer" && event.n === RESCUE.great.cheers);
}

/** Every event of whole flights by all sorts of children, with the sea as it was right after it. */
const HEARD: { event: SeaEvent; sea: SeaState; at: number }[] = [];
for (const child of [ace, halting, wild(4)]) fly(child, { most: 40, look: (sea, events) => events.forEach((event) => HEARD.push({ event, sea, at: sea.now })) });
// Up by the edge of the sky, and a loop with too little room for it.
fly(held({ throttle: 1 }), { most: 3, look: (sea, events) => events.forEach((event) => HEARD.push({ event, sea, at: sea.now })) });
for (const type of ["loop", "waggle", "edge"] as const) HEARD.push({ event: type === "waggle" ? { type } : ({ type } as SeaEvent), sea: newSea([], 0), at: 0 });

/** A party with everything in it: idle, or with a child who asks Quinn and is `slow` to find the star. */
function partyOf({ asks = 14, finds = 12, seconds = 90, taken = false, slow = 0 } = {}): { event: PartyEvent; party: PartyState; at: number }[] {
  const heard: { event: PartyEvent; party: PartyState; at: number }[] = [];
  let party = newParty(0, taken);
  const walk = [
    { x: -19.6, z: 21.6 },
    { x: -9.6, z: 10.4 },
    { x: 29.4, z: -21 },
  ];
  for (let t = 1 / 30; t < seconds; t += 1 / 30) {
    if (t >= asks && party.taken === (taken ? 1 : 0)) party = askForPhoto(party);
    if (party.stage === "end" && party.now - party.since > 2) party = closeAlbum(party);
    const there = party.stage === "missing" && party.now - party.since > finds;
    const milo = { ...(there ? STAR : walk[Math.floor(t / 3) % 3]), y: 1.6 };
    const step = tickParty(party, t, { milo, hands: true, hopped: false, ready: (world) => t >= slow * COMING.indexOf(world) });
    party = step.state;
    for (const event of step.events) heard.push({ event, party, at: t });
  }
  return heard;
}

/** A visit to the field in which everything happens that can: one call after another, a nap, a look from above, and four pictures. */
function fieldVisit(): { event: FieldEvent; field: FieldState; at: number }[] {
  const heard: { event: FieldEvent; field: FieldState; at: number }[] = [];
  let field = newField(0, 0, false);
  let open = 0;
  const milo = { ...FIELD_START, yaw: 0 };
  const calls: readonly CallName[] = ["hooray", "line", "line", "shape", "shape", "shape", "shape", "hug"];
  const does = (step: { state: FieldState; events: FieldEvent[] }) => {
    field = step.state;
    for (const event of step.events) heard.push({ event, field, at: field.now });
  };
  for (let i = 1; i < 424 * 20; i++) {
    const t = i / 20;
    const second = i % 20 === 0 ? i / 20 : -1;
    if (second >= 40 && second < 40 + 4 * calls.length && second % 4 === 0) does(callAll(field, calls[second / 4 - 10], 0));
    if (second === 120) does(lookFromAbove(field));
    // Once he calls for something as he runs, and once more.
    if (second === 111) does(callAll(field, "hug", 0));
    if (second === 114) does(callAll(field, "shape", 0));
    // From the third minute on a picture every seventy seconds: faster than anybody runs.
    if (t > 140) open = (t - 140) % 70 < 65 ? ((t - 140) % 70) / 100 : 0;
    if (t > 140 && open === 0) does(sowAgain(field));
    const runs = (t > 20 && t < 30) || (t > 110 && t < 119) || t > 140;
    if (runs) milo.x = 20 * Math.sin(t);
    does(tickField(field, t, { milo, hands: runs, hopped: false, view: { yaw: 0, pitch: 0.6, distance: 18 }, ready: () => true, near: t > 14 && t < 20 ? "pip" : null, open }));
  }
  return heard;
}

/** What somebody or an island is called is nobody's fault: Drop, and Jungle Falls. */
const NAMES = new RegExp(`\\b(${[...EVERYBODY.map((one) => one.name), ...GUEST_WORLDS.map((world) => getWorld(world).name)].join("|")})\\b`, "g");

function checkLine(line: string, most: number): void {
  expect(line.length, line).toBeLessThanOrEqual(most);
  expect(line, line).toMatch(/^[A-Z0-9].*[!?.]$/);
  expect(line.replace(NAMES, "Pip"), line).not.toMatch(NEVER);
  expect(line, line).not.toMatch(/undefined|NaN|null|\.\d|\bthe the\b|!!/);
  expect(line, line).not.toMatch(/\ba [aeiou]/i);
  expect(line, line).not.toMatch(/\b(?:one|1) (?:friends|clouds|islands|snores|more snores)\b/i);
}

describe("what is said over the sea", () => {
  it("something is said of everything that is worth it, in every flight, and nothing against the rules", () => {
    const heard = new Set<string>();
    for (const { event, sea } of HEARD) {
      const words = seaWords(event, sea);
      expect(words !== null, event.type).toBe(SEA[event.type] && !goesWithout(event));
      heard.add(event.type);
      // It stands on a plate a phone's screen wide, and is read while flying.
      if (words) checkLine(words.line, 64);
    }
    expect([...heard].sort()).toEqual(Object.keys(SEA).sort());
  });

  it("says at the first cloud how to wake it", () => {
    const first = HEARD.filter(({ event, sea }) => event.type === "near" && GUEST_WORLDS.every((world) => sea.islands[world].stage !== "following"));
    // Once in every flight at least: also when somebody goes on to another cloud before the first one is awake.
    expect(first.length).toBeGreaterThanOrEqual(3);
    for (const { event, sea } of first) expect(seaWords(event, sea)!.line).toMatch(/\bcloud\b.*\bthrough\b.*\bsnores\b.*\bwake\b/);
  });

  it("asks at every other which island it is by what is sticking out of the cloud, and tells when the cloud wakes", () => {
    for (const { event, sea } of HEARD) {
      if (event.type === "near" && GUEST_WORLDS.some((world) => sea.islands[world].stage === "following")) {
        expect(seaWords(event, sea)!.line).toContain(LANDMARKS[event.world].says);
        expect(seaWords(event, sea)!.line).toMatch(/\?$/);
        expect(seaWords(event, sea)!.line).not.toContain(getWorld(event.world).name);
      }
      if (event.type === "wakes") expect(seaWords(event, sea)!.line).toContain(getWorld(event.world).name);
    }
  });

  it("counts the snores down", () => {
    const lines = HEARD.filter(({ event }) => event.type === "pop" && event.world === "forest" && event.left > 0).map(({ event, sea }) => seaWords(event, sea)!.line);
    expect(lines.slice(0, 4)).toEqual(["Four more!", "Three more!", "Two more!", "One more!"]);
  });

  it("asks everybody aboard as the first friend hops, once the island has been named", () => {
    const hops = HEARD.filter(({ event }) => event.type === "aboard");
    const asked = hops.filter(({ event, sea }) => seaWords(event, sea));
    expect(asked.map(({ event }) => (event.type === "aboard" ? event.who : ""))).toEqual(HEARD.flatMap(({ event }) => (event.type === "wakes" ? [passengersOf(event.world)[0].id] : [])));
    for (const { event, sea } of asked) expect(seaWords(event, sea)!.line).toMatch(/\baboard\b/);
  });

  it("names the little ones who are still out there", () => {
    for (const { event, sea } of HEARD) {
      if (event.type !== "fetch") continue;
      const { line } = seaWords(event, sea)!;
      littleOnesOf(event.world).forEach((little, i) => {
        if (sea.islands[event.world].caught[i] === null) expect(line, line).toMatch(new RegExp(`\\b${little.name}\\b`));
        else expect(line, line).not.toMatch(new RegExp(`\\b${little.name}\\b`));
      });
    }
    const all = newSea([], 0);
    expect(seaWords({ type: "fetch", world: "forest" }, all)!.line).toBe("Now fetch Pip, Pop and Puddle!");
    const oneLeft = { ...all, islands: { ...all.islands, forest: { ...all.islands.forest, caught: [1, null, 2] } } };
    expect(seaWords({ type: "fetch", world: "forest" }, oneLeft)!.line).toBe("Now fetch Pop!");
    // Whoever has caught them all before the cloud was up has nothing more to fetch.
    const none = { ...all, islands: { ...all.islands, forest: { ...all.islands.forest, caught: [1, 3, 2] } } };
    expect(seaWords({ type: "fetch", world: "forest" }, none)).toBeNull();
  });

  it("each little one is greeted by name, and the last one with everybody", () => {
    for (const { event, sea } of HEARD) {
      if (event.type !== "caught") continue;
      const { line } = seaWords(event, sea)!;
      expect(line).toContain(passengersOf(event.world).find((one) => one.id === event.who)!.name);
      expect(/everybody/i.test(line)).toBe(event.left === 0);
    }
  });

  it("says how many are flying with him, and when half of the clouds are awake", () => {
    const told = HEARD.filter(({ event }) => event.type === "together").map(({ event, sea }) => ({ event: event as Extract<SeaEvent, { type: "together" }>, line: seaWords(event, sea)!.line }));
    expect(told.length).toBeGreaterThan(18);
    for (const { event, line } of told) {
      expect(line).toMatch(event.aboard < 200 ? new RegExp(`\\b${numberWord(event.aboard)}\\b`, "i") : /two hundred/i);
    }
    // Once in every flight.
    expect(told.filter(({ line }) => /half/i.test(line))).toHaveLength(told.filter(({ event }) => event.aboard === 200).length);
  });

  it("the first words of all say what to do, and later how many clouds are left", () => {
    // No longer than anything else on that plate: on a small phone there is only so much sky.
    checkLine(seaWelcome(newSea([], 0), false), 64);
    expect(seaWelcome(newSea([], 0), false)).toMatch(/\bEighteen clouds\b.*\barrow\b.*\bwake\b/);
    for (let n = 1; n < 18; n++) {
      const line = seaWelcome(newSea(GUEST_WORLDS.slice(0, n), 0), false);
      checkLine(line, 64);
      expect(line).toMatch(/\bstill\b.*\barrow\b/);
      if (n === 17) expect(line).toMatch(/\bOne cloud is\b/);
      else expect(line).toMatch(/\bclouds are\b/);
    }
    expect(seaWelcome(newSea(GUEST_WORLDS.slice(0, 6), 0), false)).toMatch(/\bTwelve clouds\b/);
    // On a flight for fun nobody is told that everybody was asleep all the time.
    checkLine(seaWelcome(newSea([], 0), true), 64);
    expect(seaWelcome(newSea([], 0), true)).not.toBe(seaWelcome(newSea([], 0), false));
  });

  it("each line can be said before the next one that matters begins", () => {
    // Of a sure pilot's flight, who gives them least time.
    const { events } = fly(ace);
    const said = ["near", "wakes", "aboard", "fetch", "together", "everybody", "great", "opens"] as const;
    const sea = newSea([], 0);
    const told = events.filter((event) => (said as readonly string[]).includes(event.type) && seaWords(event, sea));
    expect(ofType(told, "aboard")).toHaveLength(18);
    for (let i = 1; i < told.length; i++) {
      const line = seaWords(told[i - 1], sea)!.line;
      // A cloud can be woken while it is still being asked whose it is, and he can shout Hooray as soon as he likes.
      if (told[i - 1].type === "near" || told[i - 1].type === "great") continue;
      expect(sayingTime(line), `${line} (${told[i - 1].type}, ${told[i].type})`).toBeLessThan((told[i].at - told[i - 1].at) * 1000 + 300);
    }
    // And they hear whose island it is before all are aboard; that everybody is there is only said at the very end.
    expect(ofType(events, "wakes")).toHaveLength(18);
    expect(ofType(events, "everybody")).toHaveLength(1);
  });
});

describe("what there is to do over the sea", () => {
  /** What stood on the plate in whole flights, by what was going on. */
  const told = new Map<string, Set<string>>();
  for (const child of [ace, halting, wild(4)]) {
    fly(child, {
      most: 40,
      look: (sea) => {
        const at = underWay(sea);
        const going = sea.phase !== "flying" ? sea.phase : sea.show ? sea.show.kind : at ? sea.islands[at].stage : sea.target === "airfield" ? "home" : "open";
        told.set(going, (told.get(going) ?? new Set()).add(seaHow(sea)));
      },
    });
  }

  it("stands on the plate all the time, and is the same for the same thing", () => {
    expect([...told.keys()].sort()).toEqual(["asleep", "boarding", "done", "home", "joining", "open", "opening", "parade", "round", "waking"]);
    for (const [going, lines] of told) {
      expect([...lines], going).toHaveLength(1);
      // It has one row beside the arrow's part of the sky, on the smallest window that shows it.
      for (const line of lines) checkLine(line, 44);
    }
  });

  it("is what brings him on", () => {
    const line = (going: string) => [...told.get(going)!][0];
    expect(line("open")).toMatch(/arrow.*cloud/);
    expect(line("asleep")).toMatch(/through the snores/);
    expect(line("boarding")).toMatch(/little ones/);
    expect(line("home")).toMatch(/arrow.*great cloud/);
    expect(line("round")).toMatch(/Hooray/);
    // Where there is nothing to do he is told what there is to see.
    for (const going of ["waking", "joining", "parade", "opening"]) expect(line(going), going).not.toMatch(/arrow|Fly|Fetch|Shout/);
    expect(line("waking")).toMatch(/waking up/);
    expect(line("joining")).toMatch(/aboard/);
    expect(line("parade")).toMatch(/all flying with you/);
  });
});

describe("what is only said by the way over the sea", () => {
  it("is what goes on without a word: a count, a loop, a breath of wind; never what there is to do, or who is there", () => {
    const by = new Map<string, boolean>();
    for (const { event } of HEARD) {
      const { type } = event;
      if (!SEA[type]) continue;
      by.set(type, seaByTheWay(event));
    }
    expect([...by].filter(([, way]) => way).map(([type]) => type).sort()).toEqual(["edge", "loop", "pop", "waggle", "wind"]);
    expect([...by].filter(([, way]) => !way).map(([type]) => type).sort()).toEqual(["aboard", "caught", "cheer", "everybody", "fetch", "great", "near", "opens", "together", "wakes"]);
  });
});

describe("what is said at the party", () => {
  it("something is said of everything that is worth it, and nothing against the rules", () => {
    const heard = new Set<string>();
    for (const { event } of [...partyOf(), ...partyOf({ finds: 60 }), ...partyOf({ asks: 1000 }), ...partyOf({ asks: 3, slow: 1.2 })]) {
      const words = partyWords(event);
      expect(words !== null || (event.type === "click" && event.n === 1), event.type).toBe(PARTY_EVENTS[event.type]);
      heard.add(event.type);
      if (words) checkLine(words.line, 64);
    }
    // He is fetched only if he does not come.
    heard.add("fetched");
    checkLine(partyWords({ type: "fetched" })!.line, 64);
    expect([...heard].sort()).toEqual(Object.keys(PARTY_EVENTS).sort());
  });

  it("everybody says who they are, and where they come from stands beside it", () => {
    for (const who of [...EVERYBODY, ...HOSTS]) {
      const { name, from, line } = nameWords(who.id);
      expect(name).toBe(who.name);
      expect(from).toBe(getWorld(who.world).name);
      checkLine(line, 40);
      expect(line).toContain(who.name);
    }
    for (const lamb of EXTRAS) {
      const { name, line } = nameWords(lamb.id);
      checkLine(line, 40);
      expect(line).toMatch(/Lola's lambs/);
      expect(name).toBe("Lola's lamb");
    }
    // At the very end there is one name for all six, and they say it together.
    checkLine(LAMBS.line, 40);
    expect(LAMBS.line).toContain(`We are ${LAMBS.name}`);
    expect(partyWords({ type: "hello", who: "olive" })!.line).toBe(nameWords("olive").line);
    expect(() => nameWords("nobody")).toThrow();
  });

  it("a name does not take the place of what Quinn calls, or of what the photograph needs him to do", () => {
    const waits = partyOf().filter(({ event }) => partyByTheWay(event));
    expect(new Set(waits.map(({ event }) => event.type))).toEqual(new Set(["hello"]));
  });

  it("he is told that somebody is missing, who it is, and where to run", () => {
    const { line } = partyWords({ type: "missing" })!;
    expect(line).toMatch(/Milo/);
    expect(line).toMatch(/golden star/);
    expect(partyWords({ type: "reminds" })!.line).toMatch(/golden star/);
  });

  it("whoever comes in is welcomed, and one who was there before is welcomed back", () => {
    checkLine(partyWelcome(false), 95);
    checkLine(partyWelcome(true), 95);
    expect(partyWelcome(false)).toMatch(/^Welcome to the party, Milo!/);
    expect(partyWelcome(true)).toMatch(/^Welcome back to the party, Milo!/);
  });

  it("each line can be said before the next one of the photograph begins", () => {
    const told = partyOf().filter(({ event }) => ["gather", "click", "missing", "smile", "end"].includes(event.type));
    for (let i = 1; i < told.length; i++) {
      const words = partyWords(told[i - 1].event);
      if (words) expect(sayingTime(words.line), words.line).toBeLessThan((told[i].at - told[i - 1].at) * 1000);
    }
    expect(PARTY.looked).toBeGreaterThan(3);
  });
});

describe("what is said in Friendship Field", () => {
  const HEARD_THERE = fieldVisit();

  it("something is said of everything that is worth it, and nothing against the rules", () => {
    const heard = new Set<string>();
    for (const { event, field } of HEARD_THERE) {
      const words = fieldWords(event, field);
      expect(words !== null || (event.type === "up" && field.painted !== null), event.type).toBe(FIELD_EVENTS[event.type]);
      heard.add(event.type);
      if (words) checkLine(words.line, 64);
    }
    expect([...heard].sort()).toEqual(Object.keys(FIELD_EVENTS).sort());
    expect(new Set(HEARD_THERE.flatMap(({ event }) => (event.type === "calls" ? [event.call] : [])))).toEqual(new Set(["hooray", "line", "together", "heart", "star", "smile", "dance", "hug"]));
  });

  it("each call has words of its own, and each picture is told what it is", () => {
    const calls = (["hooray", "line", "together", "heart", "star", "smile", "dance", "hug"] as const).map((call) => fieldWords({ type: "calls", call }, { painted: null })!.line);
    expect(new Set(calls).size).toBe(8);
    expect(calls[3]).toMatch(/heart/);
    expect(calls[4]).toMatch(/star/);
    const pictures = [0, 1, 2, 3].map((n) => fieldWords({ type: "picture", n }, { painted: null })!.line);
    expect(new Set(pictures).size).toBe(PICTURES.length);
    expect(pictures[0]).toMatch(/you/);
    for (const [n, what] of [[1, /butterfly/], [2, /whale/], [3, /rainbow/]] as const) expect(pictures[n]).toMatch(what);
    // They come round again, and are the same then.
    for (let n = 0; n < 4; n++) expect(fieldWords({ type: "picture", n: n + 4 }, { painted: null })!.line).toBe(pictures[n]);
  });

  it("whatever has to wait until he stands still tells him so, and what it is", () => {
    for (const [call, what] of [["heart", /heart/], ["star", /star/], ["smile", /smile/], ["dance", /dance/], ["hug", /hug/]] as const) {
      const { line } = fieldWords({ type: "waits", call }, { painted: null })!;
      checkLine(line, 52);
      expect(line).toMatch(/^Stand still\b/);
      expect(line).toMatch(what);
    }
  });

  it("whoever is met says who they are, as at the party", () => {
    expect(fieldWords({ type: "hello", who: "olive" }, { painted: null })!.line).toBe(nameWords("olive").line);
  });

  it("when a picture opens it is told once: the camera going up says nothing of its own", () => {
    expect(fieldWords({ type: "up" }, { painted: { at: 0, x: 0, z: 0 } })).toBeNull();
    const [paints] = HEARD_THERE.filter(({ event }) => event.type === "paints");
    const together = HEARD_THERE.filter(({ at }) => at === paints.at).flatMap(({ event, field }) => fieldWords(event, field) ?? []);
    expect(together).toHaveLength(1);
  });

  it("each line can be said before the next one that matters begins", () => {
    const told = HEARD_THERE.filter(({ event, field }) => fieldWords(event, field) && !fieldByTheWay(event));
    for (let i = 1; i < told.length; i++) {
      // Whoever calls before the last call is over wants the next one.
      if (told[i].event.type === "calls") continue;
      const { line } = fieldWords(told[i - 1].event, told[i - 1].field)!;
      expect(sayingTime(line), `${line} (${told[i].event.type})`).toBeLessThan((told[i].at - told[i - 1].at) * 1000);
    }
    expect(TOGETHER.rises).toBeGreaterThan(2);
  });

  it("a name, a nap and a look from above do not take the place of what is being said", () => {
    expect(new Set(HEARD_THERE.filter(({ event }) => fieldByTheWay(event)).map(({ event }) => event.type))).toEqual(new Set(["hello", "dozes", "wakes", "up"]));
  });

  it("whoever comes for the first time is asked who may be there, and one who was there before is told who is coming", () => {
    for (const again of [false, true]) checkLine(fieldWelcome(again), 95);
    expect(fieldWelcome(false)).toMatch(/big green field/);
    expect(fieldWelcome(true)).toMatch(/Friendship Field again/);
  });
});

describe("what the friends of the airfield say", () => {
  const checkScript = (script: DialogScript): void => {
    for (const line of script.lines) checkLine(line, 90);
    expect(script.lines[0]).toMatch(/^[A-Z][a-z, -]+! /);
    expect(script.lines.length).toBeLessThanOrEqual(3);
    if (script.action) expect(script.actionLabel!.length).toBeLessThanOrEqual(16);
    else expect(script.actionLabel).toBeUndefined();
  };

  it("once her gliders are home Suki asks Milo to wake the clouds", () => {
    const script = sukisScript(INVITED);
    checkScript(script);
    expect(script).toMatchObject({ speaker: "suki", action: { type: "fly", to: "sea" } });
    expect(script.lines.join(" ")).toMatch(/party/);
    expect(script.lines.join(" ")).toMatch(/clouds .*asleep/);
    // It is she whom a child talks to: that is what she says from then on.
    expect(npcDialog("suki", INVITED)).toEqual(script);
    expect(npcDialog("suki", createProgress()).action).toEqual({ type: "start-rescue" });
  });

  it("she says how many are on their way, and how many clouds are still asleep", () => {
    for (let n = 1; n < 18; n++) {
      const script = sukisScript(home(n));
      checkScript(script);
      expect(script.action, `${n}`).toEqual({ type: "fly", to: "sea" });
      expect(script.lines.join(" ")).toMatch(n === 17 ? /\bOne cloud is\b/ : /\bclouds are\b/);
    }
    expect(sukisScript(home(1)).lines.join(" ")).toMatch(/\bSix friends\b/);
    expect(sukisScript(home(4)).lines.join(" ")).toMatch(/\b24 friends\b/);
  });

  it("with everybody there she takes him to the party", () => {
    checkScript(sukisScript(HOME));
    expect(sukisScript(HOME).action).toEqual({ type: "fly", to: "party" });
  });

  it("and once they are all in the picture to Friendship Field, where everybody wants to run with him", () => {
    for (const progress of [DONE, FOLLOWED]) {
      checkScript(sukisScript(progress));
      expect(sukisScript(progress).action).toEqual({ type: "fly", to: "field" });
      expect(sukisScript(progress).lines.join(" ")).toMatch(/[Ee]verybody/);
      expect(sukisScript(progress).lines.join(" ")).toMatch(/\b[Ff]ield\b/);
      expect(npcDialog("suki", progress)).toEqual(sukisScript(progress));
    }
    expect(sukisScript(FOLLOWED).lines).not.toEqual(sukisScript(DONE).lines);
  });

  it("her sign asks for him until the photograph is taken and they have all run after him", () => {
    expect(npcMood("suki", createProgress())).toBe("asking");
    expect(npcMood("suki", INVITED)).toBe("asking");
    expect(npcMood("suki", HOME)).toBe("asking");
    expect(npcMood("suki", DONE)).toBe("asking");
    expect(npcMood("suki", FOLLOWED)).toBe("happy");
    // Nobody else's does.
    expect(npcMood("dottie", { ...INVITED, forest: { ...INVITED.forest, mission: "complete" } })).toBe("happy");
  });

  it("at the party each has a word for him, and only Quinn has something to do, until everybody is in the picture", () => {
    for (const progress of [HOME, DONE]) {
      const scripts = getWorld("airfield").npcs.map(({ id }) => partyScript(id, progress));
      scripts.forEach(checkScript);
      expect(new Set(scripts.map((script) => script.lines.join(" "))).size).toBe(7);
      expect(scripts.map((script) => script.speaker)).toEqual(getWorld("airfield").npcs.map((npc) => npc.id));
      for (const { speaker, action, actionLabel } of scripts) {
        if (speaker === "quinn") expect(action).toEqual({ type: "photograph" });
        // No way out is offered to anybody who is still to be in the picture: after it Suki takes him to the field, and Amelia out over the sea again.
        else expect(action).toEqual(progress === HOME ? undefined : { suki: { type: "fly", to: "field" }, amelia: { type: "fly", to: "sea" } }[speaker as string]);
        expect(actionLabel === undefined).toBe(action === undefined);
      }
    }
    // Each with their own call, as on every other day.
    for (const { id } of getWorld("airfield").npcs) {
      const call = npcDialog(id, createProgress()).lines[0].split("!")[0];
      expect(partyScript(id, HOME).lines[0].split("!")[0], id).toBe(call);
    }
    expect(partyScript("quinn", HOME).lines.join(" ")).toMatch(/Everybody you know is here.* one big photograph/);
    // While they are still coming down nobody says that they are all there.
    for (const id of ["quinn", "suki"] as const) {
      const early = partyScript(id, HOME, 53).lines;
      expect(early[0], id).toMatch(/they are all coming, Milo!/i);
      expect(early.slice(1), id).toEqual(partyScript(id, HOME).lines.slice(1));
      expect(partyScript(id, HOME, 200), id).toEqual(partyScript(id, HOME));
    }
    expect(partyScript("quinn", DONE).lines.join(" ")).toMatch(/lovely photograph .*again\?/);
    expect(partyScript("suki", HOME).lines.join(" ")).toMatch(/Quinn/);
  });

  it("at the party only Quinn's sign asks for him, until the photograph is taken, and then Suki's", () => {
    for (const { id } of getWorld("airfield").npcs) {
      expect(partyMood(id, HOME), id).toBe(id === "quinn" ? "asking" : "happy");
      expect(partyMood(id, DONE), id).toBe(id === "suki" ? "asking" : "happy");
      expect(partyMood(id, FOLLOWED), id).toBe("happy");
    }
  });
});
