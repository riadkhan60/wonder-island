/** What is said and shown in the last chapter: over the sea, at the party, and by the friends of the airfield. */
import { describe, expect, it } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { npcDialog, npcMood, type DialogScript } from "@/game/logic/dialogs";
import { numberWord } from "@/game/logic/narration";
import { bringHome, createProgress, takePhotograph } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";
import { ace, fly, halting, held, ofType, wild } from "@/test/bigRescue";
import { invitedProgress } from "@/test/invited";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS, passengersOf } from "./cast";
import { PARTY, askForPhoto, closeAlbum, newParty, tickParty, type PartyEvent, type PartyState } from "./party";
import { STAR } from "./photo";
import { RESCUE, newSea, underWay, type SeaEvent, type SeaState } from "./rescue";
import { LANDMARKS } from "./sea";
import { littleOnesOf } from "./adrift";
import { LAMBS, nameWords, partyByTheWay, partyMood, partyScript, partyWelcome, partyWords, seaByTheWay, seaHow, seaWelcome, seaWords, sukisScript } from "./words";

/** Words that would frighten, blame or hurry somebody. */
const NEVER = /\b(wrong|fail\w*|lose|lost|bad|not|missed|mistake|oops|last place|win|won|winner|prize|crash\w*|fall|falls|falling|fell|hit|hits|shoot\w*|shot|bomb\w*|drop\w*|fire\w*|danger\w*|safe\w*|alarm|emergency|scary|hurry|quick\w*|late|slow|slowest|alone|afraid|cold|cry\w*|dark\w*|storm\w*)\b/i;
const INVITED = invitedProgress();
const HOME = GUEST_WORLDS.reduce(bringHome, INVITED);
const DONE = takePhotograph(HOME);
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
  click: true,
  missing: true,
  reminds: true,
  fetched: true,
  smile: true,
  end: true,
  place: false,
  light: false,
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
function partyOf({ asks = 14, finds = 12, seconds = 90, taken = false } = {}): { event: PartyEvent; party: PartyState; at: number }[] {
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
    const step = tickParty(party, t, { milo, hands: true, hopped: false, ready: () => true });
    party = step.state;
    for (const event of step.events) heard.push({ event, party, at: t });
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
    expect([...told.keys()].sort()).toEqual(["asleep", "boarding", "done", "home", "joining", "open", "opening", "round", "waking"]);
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
    for (const going of ["waking", "joining", "opening"]) expect(line(going), going).not.toMatch(/arrow|Fly|Fetch|Shout/);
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
    for (const { event } of [...partyOf(), ...partyOf({ finds: 60 }), ...partyOf({ asks: 1000 })]) {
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
    for (const progress of [HOME, DONE]) {
      checkScript(sukisScript(progress));
      expect(sukisScript(progress).action).toEqual({ type: "fly", to: "party" });
    }
  });

  it("her sign asks for him until the photograph is taken", () => {
    expect(npcMood("suki", createProgress())).toBe("asking");
    expect(npcMood("suki", INVITED)).toBe("asking");
    expect(npcMood("suki", HOME)).toBe("asking");
    expect(npcMood("suki", DONE)).toBe("happy");
    // Nobody else's does.
    expect(npcMood("dottie", { ...INVITED, forest: { ...INVITED.forest, mission: "complete" } })).toBe("happy");
  });

  it("at the party each has a word for him, and only Quinn has something to do", () => {
    for (const progress of [HOME, DONE]) {
      const scripts = getWorld("airfield").npcs.map(({ id }) => partyScript(id, progress));
      scripts.forEach(checkScript);
      expect(new Set(scripts.map((script) => script.lines.join(" "))).size).toBe(7);
      expect(scripts.map((script) => script.speaker)).toEqual(getWorld("airfield").npcs.map((npc) => npc.id));
      for (const { speaker, action, actionLabel } of scripts) {
        if (speaker === "quinn") expect(action).toEqual({ type: "photograph" });
        // The way out over the sea is not offered to anybody who is still to be in the picture.
        else expect(action).toEqual(speaker === "suki" && progress === DONE ? { type: "fly", to: "sea" } : undefined);
        expect(actionLabel === undefined).toBe(action === undefined);
      }
    }
    // Each with their own call, as on every other day.
    for (const { id } of getWorld("airfield").npcs) {
      const call = npcDialog(id, createProgress()).lines[0].split("!")[0];
      expect(partyScript(id, HOME).lines[0].split("!")[0], id).toBe(call);
    }
    expect(partyScript("quinn", HOME).lines.join(" ")).toMatch(/Everybody you know is here.* one big photograph/);
    expect(partyScript("quinn", DONE).lines.join(" ")).toMatch(/lovely photograph .*again\?/);
    expect(partyScript("suki", HOME).lines.join(" ")).toMatch(/Quinn/);
  });

  it("at the party only Quinn's sign asks for him, until the photograph is taken", () => {
    for (const { id } of getWorld("airfield").npcs) {
      expect(partyMood(id, HOME), id).toBe(id === "quinn" ? "asking" : "happy");
      expect(partyMood(id, DONE), id).toBe("happy");
    }
  });
});
