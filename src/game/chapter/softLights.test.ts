/** The soft lights that open in the sky over the great cloud, one now and then, and more of them once the big picture is taken. */
import { describe, expect, it } from "vitest";
import { SCREENS, seen } from "@/test/screen";
import { GUEST_WORLDS } from "./cast";
import { PARTY, newParty, partyShot, tickParty, type PartyEvent, type PartyState } from "./party";
import { CLOUD_ROOM, cloudAt } from "./partyMoves";
import { PARTY_START } from "./partyPlaces";
import { GREAT_CLOUD } from "./photo";
import { SOFT, howBright, howOpen, softLights, type SoftLight } from "./softLights";

const MILO = { x: PARTY_START.x, y: PARTY_START.y, z: PARTY_START.z };

/** Nobody touches anything: the photograph is taken by itself, and the card stays open. */
function watch(fps: number, seconds = 100, began = 100) {
  let party = newParty(began, false);
  const events: (PartyEvent & { at: number })[] = [];
  const seenLights = new Map<number, { first: number; last: number; stage: string }>();
  const states: PartyState[] = [];
  for (let i = 1; i <= seconds * fps; i++) {
    const next = tickParty(party, began + i / fps, { milo: MILO, hands: false, hopped: false, ready: () => true });
    party = next.state;
    states.push(party);
    events.push(...next.events.map((event) => ({ ...event, at: party.now })));
    for (const light of softLights(party)) {
      const known = seenLights.get(light.n);
      if (known) known.last = party.now;
      else seenLights.set(light.n, { first: party.now, last: party.now, stage: party.stage });
    }
  }
  return { party, events, lights: seenLights, states };
}
const watched = watch(30);

describe("the soft lights over the party", () => {
  it("open one after another now and then, and more of them once the big picture is taken", () => {
    const begins = [...watched.lights.values()];
    const cheered = watched.events.find((event) => event.type === "click" && event.n === 2)!.at;
    const [before, after] = [begins.filter((light) => light.first < cheered), begins.filter((light) => light.first >= cheered)];
    expect(before.length).toBeGreaterThan(8);
    expect(after.length).toBeGreaterThan(8);
    const steps = (lights: typeof begins) => lights.slice(1).map((light, i) => light.first - lights[i].first);
    for (const step of steps(before.slice(1))) expect(step).toBeCloseTo(SOFT.every, 1);
    for (const step of steps(after)) expect(step).toBeCloseTo(SOFT.often, 1);
    expect(SOFT.every).toBeGreaterThan(3);
    // Nothing here flashes: never so much as one in a second.
    expect(SOFT.often).toBeGreaterThan(1.2);
  });

  it("each opens slowly, floats there and fades away, without a jump", () => {
    let [open, bright] = [howOpen(0, false), howBright(0)];
    expect(bright).toBe(0);
    let brightest = 0;
    for (let t = 0; t <= SOFT.lasts + 0.2; t += 1 / 30) {
      const [now, light] = [howOpen(t, false), howBright(t)];
      expect(now).toBeGreaterThanOrEqual(open - 1e-6);
      expect(Math.abs(light - bright)).toBeLessThan(0.14);
      expect(now - open).toBeLessThan(0.16);
      [open, bright] = [now, light];
      brightest = Math.max(brightest, light);
    }
    expect(brightest).toBeCloseTo(1, 2);
    expect(howBright(SOFT.lasts)).toBeCloseTo(0, 5);
    expect(howBright(0.1)).toBeLessThan(0.4);
    expect(howBright(1.2)).toBeGreaterThan(0.9);
    // With less motion they are as wide as they are from the first moment, and only grow bright and faint.
    for (const t of [0, 0.3, 1, 3]) expect(howOpen(t, true)).toBe(1);
  });

  it("are all there as long as they can be seen, and gone afterwards", () => {
    const cheered = watched.events.find((event) => event.type === "click" && event.n === 2)!.at;
    for (const [n, { first, last }] of watched.lights) {
      if (last > 199 || first < 100.1) continue;
      expect(last - first, `${n}`).toBeGreaterThan(SOFT.lasts - 0.1);
      expect(last - first, `${n}`).toBeLessThan(SOFT.lasts + 0.1);
    }
    // One that would only have opened with the cheering does not come up in the middle of its time.
    for (const { first } of watched.lights.values()) if (first > cheered) expect(first).toBeGreaterThan(cheered + 0.02);
    for (const party of watched.states) expect(softLights(party).length).toBeLessThanOrEqual(SOFT.most);
  });

  it("are to be seen above the great cloud on every screen, from where he comes in and while everybody cheers", () => {
    const [cheering] = watched.states.filter((party) => party.stage === "second" && party.now - party.since > PARTY.cheers - 0.1);
    const faults: string[] = [];
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const start = { x: 0, y: 6.4, z: 33, lookX: 0, lookY: 4.5, lookZ: 0 };
      for (const [name, shot] of [["start", start], ["cheering", partyShot(cheering, aspect)!]] as const) {
        const top = seen({ x: 0, y: GREAT_CLOUD.top, z: -21 }, shot, aspect).y;
        for (const { x, y, z, n } of [...new Map(watched.states.flatMap((party) => softLights(party)).map((light) => [light.n, light])).values()]) {
          for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1]]) {
            const point = seen({ x: x + dx * SOFT.wide, y: y + dy * SOFT.wide, z }, shot, aspect);
            if (point.far < 0 || Math.abs(point.x) > 1 || point.y > 1) faults.push(`${name} ${wide}x${high}: light ${n} at ${point.x.toFixed(2)}, ${point.y.toFixed(2)}`);
          }
          if (seen({ x, y, z }, shot, aspect).y < top) faults.push(`${name} ${wide}x${high}: light ${n} is behind the great cloud`);
        }
      }
    }
    expect(faults).toEqual([]);
  });

  it("open where no family's cloud hangs in the sky", () => {
    const cloud = { x: 0, y: 0, z: 0, yaw: 0, boat: 1 };
    for (const party of watched.states.filter((_, i) => i % 15 === 0)) {
      for (const light of softLights(party)) {
        for (const world of GUEST_WORLDS) {
          // One that is just coming down or going back up may float past in front of a light.
          if (party.now - (party.came[world] ?? party.now) < 12 && party.came[world] !== null) continue;
          cloudAt(party, world, cloud);
          const flat = Math.hypot(cloud.x - light.x, cloud.z - light.z);
          if (Math.abs(cloud.y - light.y) < CLOUD_ROOM.tall + SOFT.wide) expect(flat, `${world} and light ${light.n}`).toBeGreaterThan(CLOUD_ROOM.wide - 1);
        }
      }
    }
  });

  it("are of another shape and another colour each time, and not in the same place", () => {
    const lights = [...new Map(watched.states.flatMap((party) => softLights(party)).map((light) => [light.n, light])).values()].sort((a, b) => a.n - b.n);
    for (let i = 1; i < lights.length; i++) {
      const [a, b] = [lights[i - 1], lights[i]];
      expect(b.shape, `${a.n} and ${b.n}`).not.toBe(a.shape);
      expect(b.tone, `${a.n} and ${b.n}`).not.toBe(a.tone);
    }
    for (const [i, b] of lights.entries()) {
      for (const a of lights.slice(Math.max(0, i - 3), i)) if (b.at - a.at < SOFT.lasts) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.n} and ${b.n}`).toBeGreaterThan(2 * SOFT.wide);
    }
    expect(new Set(lights.map((light) => light.shape)).size).toBeGreaterThan(3);
    expect(new Set(lights.map((light) => light.tone)).size).toBeGreaterThan(4);
  });

  it("keep to that at whatever moment the cheering begins, and at whatever moment everybody goes back", () => {
    const alike = new Set<string>();
    for (let cheered = 20; cheered < 80; cheered += 0.7) {
      for (const lasts of [7, 8.3, 9.4, 10.9, 12.2]) {
        const left = cheered + lasts;
        const all = new Map<number, SoftLight>();
        for (let now = cheered - 8; now < left + 12; now += 0.5) {
          for (const light of softLights({ now, cheered: now < cheered ? -Infinity : cheered, left: now < left ? -Infinity : left })) all.set(light.n, light);
        }
        const row = [...all.values()].sort((a, b) => a.n - b.n);
        for (const [i, b] of row.entries()) {
          for (const [k, a] of row.slice(Math.max(0, i - 3), i).reverse().entries()) {
            // Of two that are to be seen at the same time neither is in the place of the other, and of two running neither is like the other.
            if (b.at - a.at >= SOFT.lasts) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) < 2 * SOFT.wide || (k === 0 && (a.shape === b.shape || a.tone === b.tone))) alike.add(`${a.n} and ${b.n}, cheered at ${cheered.toFixed(1)} and gone at ${left.toFixed(1)}`);
          }
        }
      }
    }
    expect([...alike]).toEqual([]);
  });

  it("are told of as each begins, once", () => {
    const told = watched.events.filter((event) => event.type === "light");
    const begun = [...watched.lights.entries()].filter(([, light]) => light.first > 100.1);
    expect(told.map((event) => event.n)).toEqual(begun.map(([n]) => n));
    for (const event of told) expect(event.at).toBeCloseTo(watched.lights.get(event.n)!.first, 1);
  });

  it("are the same at every speed of pictures", () => {
    const quick = watch(60);
    expect([...quick.lights.keys()]).toEqual([...watched.lights.keys()]);
    const at = (states: PartyState[], now: number) => softLights(states.find((party) => party.now >= now - 1e-6)!).map(({ n, x, y }) => [n, x, y]);
    for (const now of [103, 111, 131, 157, 171, 183]) expect(at(quick.states, now)).toEqual(at(watched.states, now));
  });
});
