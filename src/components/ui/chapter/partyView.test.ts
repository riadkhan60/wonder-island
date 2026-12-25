/** What the screen shows at the party, through all of it: whose name, where the arrow leads, the first picture and the end. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GoldenStar, goldenStar } from "@/components/canvas/chapter/goldenStar";
import { passenger } from "@/game/chapter/cast";
import { PARTY, askForPhoto, closeAlbum, newParty, tickParty, type PartyState } from "@/game/chapter/party";
import { PARTY_START, PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { PAPER, STAR, photoShot } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { CAMERA } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import { onScreen } from "@/game/logic/onScreen";
import { PARTY_ROOMS } from "@/test/partyRooms";
import { follow, stageOn, type Gliding } from "./arrow";
import { partyView, partyWay, starOnPaper, type PartyView } from "./partyView";

const START = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };
const QUINN = PARTY_WORLD.npc("quinn");
const ON_THE_STAR = { x: STAR.x, y: PARTY_START.y, z: STAR.z };

/** Goes on with the party until something is so, with Milo standing where he is, and somebody touching something so that nothing goes by itself. */
function until(party: PartyState, done: (party: PartyState) => boolean, milo = START, each?: (party: PartyState) => void): PartyState {
  let now = party;
  for (let i = 0; i < 30 * 120; i++) {
    if (done(now)) return now;
    now = tickParty(now, now.now + 1 / 30, { milo, hands: true, hopped: false, ready: () => true }).state;
    each?.(now);
  }
  throw new Error(`Still ${now.stage}`);
}
const begun = (taken = false) => until(newParty(0, taken), ({ stage }) => stage === "party");
/** All of the photograph from its asking on: he goes to the star at once. */
function photograph(each?: (party: PartyState) => void): PartyState {
  const missing = until(askForPhoto(begun()), ({ stage }) => stage === "missing", START, each);
  const end = until(missing, ({ stage }) => stage === "end", ON_THE_STAR, each);
  return until(closeAlbum(end), ({ stage }) => stage === "party", START, each);
}

describe("the screen at the party", () => {
  it("has somebody's name on it for as long as Milo is with them, and nobody's while the photograph is taken", () => {
    const party = until(begun(), ({ near }) => near !== null, { ...START, x: QUINN.x, z: QUINN.z + 1 });
    expect(partyView(party).near).toBe("quinn");
    expect(partyView(until(party, ({ near }) => near === null)).near).toBeNull();
    // As he comes he sees all of them, and no name on top of them.
    expect(partyView({ ...newParty(0, false), near: "quinn" }).near).toBeNull();
    const named: string[] = [];
    photograph((party) => {
      if (party.stage !== "party" && partyView(party).near !== null) named.push(party.stage);
    });
    expect(named).toEqual([]);
  });

  it("knows while the photograph is being taken, from the call to the end: then nothing else stands on it", () => {
    const seen = new Map<string, boolean>();
    photograph((party) => seen.set(party.stage, partyView(party).taking));
    expect([...seen]).toEqual([
      ["gathering", true],
      ["first", true],
      ["missing", true],
      ["smile", true],
      ["second", true],
      ["end", true],
      ["leaps", false],
      ["back", false],
      ["party", false],
    ]);
    expect(partyView({ ...newParty(0, false), stage: "fetched" }).taking).toBe(true);
    expect(partyView(newParty(0, false)).taking).toBe(false);
  });

  it("holds up the first picture a moment after the click, until they see who is missing", () => {
    const shown: { stage: string; at: number }[] = [];
    let was = false;
    photograph((party) => {
      const { print } = partyView(party);
      if (print !== was) shown.push({ stage: party.stage, at: party.now - party.since });
      was = print;
    });
    expect(shown.map(({ stage }) => stage)).toEqual(["first", "missing"]);
    // First the click itself is seen, and then there are some seconds to look at it.
    expect(shown[0].at).toBeGreaterThan(0.5);
    expect(shown[0].at).toBeLessThan(1.3);
    expect(PARTY.looked - shown[0].at).toBeGreaterThan(3);
  });

  it("has put it away while he is asked to run to the star, however long he takes", () => {
    const missing = until(askForPhoto(begun()), ({ stage }) => stage === "missing");
    const seen: boolean[] = [];
    until(missing, ({ now, since }) => now - since > 5, START, (party) => seen.push(partyView(party).print));
    expect(seen.length).toBeGreaterThan(100);
    expect(seen).not.toContain(true);
  });

  it("has the end on it only at the end, until it is closed", () => {
    const seen = new Set<string>();
    photograph((party) => {
      if (partyView(party).theEnd) seen.add(party.stage);
    });
    expect([...seen]).toEqual(["end"]);
  });

  it("is drawn anew only now and then, however quickly the party itself goes on", () => {
    let was = "";
    let changes = 0;
    photograph((party) => {
      const words = JSON.stringify(partyView(party));
      if (words !== was) changes++;
      was = words;
    });
    expect(changes).toBeLessThan(12);
  });
});

const MISSING = { ...newParty(0, false), stage: "missing" } as const;
const CALLED = { ...newParty(0, false), stage: "party", now: 20, says: 20 + PARTY.again } as const;
const TALL = sizeOf(passenger("quinn")).tall;

/** How high and how low the golden star reaches where it hangs, as it sways up and down. */
function theStar(): { tips: number; foot: number } {
  const { geometry } = new GoldenStar(new THREE.MeshBasicMaterial()).body;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const hangs = Array.from({ length: 200 }, (_, i) => goldenStar({ ...MISSING, now: i / 20 }, false, { y: 0, turn: 0, size: 0 }).y);
  return { tips: Math.max(...hangs) + max.y, foot: Math.min(...hangs) + min.y };
}

describe("the way that the arrow shows at the party", () => {
  const to = (party: PartyState): PartyView["to"] => partyView(party).to;

  it("is to Quinn for a while after she has called, and to nobody otherwise", () => {
    const party = begun();
    expect(to(party)).toBeNull();
    const called = until(party, (now) => now.says > party.says);
    expect(to(called)).toBe("quinn");
    expect(to({ ...called, now: called.now + PARTY.shows - 0.1 })).toBe("quinn");
    expect(to({ ...called, now: called.now + PARTY.shows + 0.1 })).toBeNull();
    // He is with her already.
    expect(to({ ...called, near: "quinn" })).toBeNull();
    expect(to({ ...called, near: "rufus" })).toBe("quinn");
    expect(partyWay(called)!.goal).toMatchObject({ x: QUINN.x, z: QUINN.z });
  });

  it("is to the golden star for as long as he is missing, and nowhere while he is carried", () => {
    const ways = new Map<string, PartyView["to"]>();
    photograph((party) => {
      if (party.stage !== "party") ways.set(party.stage, to(party));
    });
    expect([...ways].filter(([, way]) => way !== null)).toEqual([["missing", "star"]]);
    expect(to({ ...newParty(0, false), stage: "fetched" })).toBeNull();
    expect(partyWay({ ...newParty(0, false), stage: "missing" })!.goal).toMatchObject({ x: STAR.x, z: STAR.z });
    expect(partyWay(newParty(0, false))).toBeNull();
  });

  it("is over the star that hangs there, and over the sign that Quinn has over her head", () => {
    const [star, quinn] = [partyWay(MISSING)!, partyWay(CALLED)!];
    const { tips } = theStar();
    expect(star.goal.y - tips).toBeGreaterThan(0.1);
    expect(star.goal.y - tips).toBeLessThan(1);
    expect(quinn.goal.y - QUINN.y - TALL).toBeGreaterThan(1.4);
    expect(quinn.goal.y - QUINN.y - TALL).toBeLessThan(2.4);
  });

  it("knows how far the star and Quinn themselves reach, so that the arrow does not stand in front of them", () => {
    const [star, quinn] = [partyWay(MISSING)!, partyWay(CALLED)!];
    const { tips, foot } = theStar();
    expect(star.top - tips).toBeGreaterThanOrEqual(0);
    expect(star.top - tips).toBeLessThan(0.1);
    expect(foot - star.foot).toBeGreaterThanOrEqual(0);
    expect(foot - star.foot).toBeLessThan(0.1);
    // Her sign may be behind the arrow, but not her head.
    expect(quinn.top - QUINN.y - TALL).toBeGreaterThanOrEqual(0);
    expect(quinn.top - QUINN.y - TALL).toBeLessThan(0.3);
    expect(quinn.foot).toBe(QUINN.y);
  });
});

describe("the arrow on the way there, as the camera behind Milo shows it", () => {
  /** Milo runs all the way there on one of the screens that were measured, with the arrow for him: how much of the way it is there, and what is wrong with it. */
  function run({ wide, high, when, ...room }: (typeof PARTY_ROOMS)[number]) {
    const party = when === "missing" ? MISSING : CALLED;
    const [{ goal, foot, top }, half] = [partyWay(party)!, 28];
    const stage = stageOn({ left: 0, top: 0, right: wide, bottom: high }, room, half);
    const from = when === "missing" ? { x: -0.1, z: 17.4 } : { x: START.x, z: START.z };
    const [dx, dz] = [goal.x - from.x, goal.z - from.z];
    const far = Math.hypot(dx, dz);
    const steps = Math.round((far - 1) / 0.1);
    const faults = new Set<string>();
    let [there, was] = [0, null as Gliding | null];
    for (let i = 0; i <= steps; i++) {
      const milo = { x: from.x + (dx / far) * i * 0.1, y: PARTY_START.y, z: from.z + (dz / far) * i * 0.1 };
      const upright = wide < high;
      const shot = orbit({ ...milo, y: milo.y + CAMERA.targetHeight }, Math.atan2(dx, dz), PARTY_WORLD.cameraPitch!, upright ? CAMERA.portraitDistance : CAMERA.distance, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
      was = follow(was, { goal, shot, onFoot: { at: milo, foot, top } }, stage, 1 / 60);
      if (was.hides) continue;
      there++;
      const { x, y } = was;
      if (x < stage.free.left - 0.01 || x > stage.free.right + 0.01 || y < stage.free.top - 0.01 || y > stage.free.bottom + 0.01) faults.add("out of its room");
      // As it glides over it may pass in front of them.
      if (Math.hypot(was.offX, was.offY) > 2) continue;
      const on = (at: { x: number; z: number }, up: number) => {
        const place = onScreen({ x: at.x, y: up, z: at.z }, shot, wide / high);
        return { x: ((place.x + 1) / 2) * wide, y: ((1 - place.y) / 2) * high };
      };
      for (const [name, at, low, up] of [["Milo", milo, milo.y, milo.y + 1.8], [when === "missing" ? "the star" : "Quinn", goal, foot, top]] as const) {
        const [feet, head] = [on(at, low), on(at, up)];
        const side = (0.4 * (feet.y - head.y)) / (up - low);
        if (Math.abs(head.x - x) < half + side && y + half > head.y + 1 && y - half < feet.y - 1) faults.add(`in front of ${name} ${(i * 0.1).toFixed(0)} m on`);
      }
    }
    return { there: there / (steps + 1), faults: [...faults] };
  }

  it("is never in front of Milo, of Quinn or of the star, and never out of its room", () => {
    const wrong = PARTY_ROOMS.flatMap((room) => run(room).faults.map((fault) => `${room.when} ${room.wide}x${room.high} ${room.touch ? "by touch" : "with keys"}: ${fault}`));
    expect(wrong).toEqual([]);
  });

  it("is there all the way for whoever plays by touch, or nearly so on the lowest phone", () => {
    const short: string[] = [];
    for (const room of PARTY_ROOMS) {
      const { touch, when, wide, high } = room;
      // On a short screen held upright the words are over Quinn's head until they have been read.
      if (!touch || (when === "called" && high > wide && (wide < 352 || high * 3 < wide * 5))) continue;
      const { there } = run(room);
      if (there < (high < 360 ? 0.7 : 0.95)) short.push(`${when} ${wide}x${high}: ${Math.round(there * 100)} % of the way`);
    }
    expect(short).toEqual([]);
  });

  it("is there all the way in every window with a keyboard that is not very low, once the words have been read", () => {
    const short = PARTY_ROOMS.filter(({ touch, when, high }) => !touch && when !== "called" && high > 416).map((room) => [`${room.when} ${room.wide}x${room.high}`, run(room).there] as const);
    expect(short.length).toBeGreaterThan(12);
    expect(short.filter(([, there]) => there < 0.95)).toEqual([]);
  });
});

describe("the empty place on the first picture", () => {
  it("is where the golden star is on it, in the middle at the front", () => {
    const { x, y, across } = starOnPaper();
    const at = onScreen({ x: STAR.x, y: PARTY_START.y, z: STAR.z }, photoShot(PAPER.shape), PAPER.shape);
    // In shares of the paper, from its top left corner: a ring as wide as Milo's place, round where he is to stand.
    expect(x).toBeCloseTo((at.x + 1) / 2, 6);
    expect(x).toBeCloseTo(0.5, 6);
    expect(y).toBeLessThan((1 - at.y) / 2);
    expect(y).toBeGreaterThan((1 - at.y) / 2 - 0.12);
    expect(across).toBeGreaterThan(0.06);
    expect(across).toBeLessThan(0.16);
    // All of the ring is on the paper.
    expect(y + (across / 2) * PAPER.shape).toBeLessThan(1);
  });
});
