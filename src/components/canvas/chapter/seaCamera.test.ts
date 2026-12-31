/** What the camera shows on the flight over the sea: Buttercup, the cloud that wakes up, everybody together from the front, and the parade behind her; always gently, or by a cut. */
import { describe, expect, it } from "vitest";
import { TAU, angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { Parade } from "@/game/chapter/parade";
import { RESCUE, newSea, tickSea, type SeaState } from "@/game/chapter/rescue";
import { BOAT, HOME_ISLET, ISLETS, LANDMARKS, inTheAir, isletOf, lidHeight, wayTo } from "@/game/chapter/sea";
import { snoreAt } from "@/game/chapter/snores";
import { planePose } from "@/game/logic/plane";
import type { ShotRuntime } from "@/game/state/runtime";
import { ace, besideIsland, fly, keys, wild, type SeaChild } from "@/test/bigRescue";
import { SCREENS, seen } from "@/test/screen";
import { GREAT_BLANKET, faceAt } from "./clouds";
import { SeaCamera } from "./seaCamera";
import { greatLook, newLook } from "./snoring";

interface Picture {
  sea: SeaState;
  was: SeaState;
  parade: Parade;
  shot: ShotRuntime;
  cut: boolean;
  turned: number;
}

const FPS = 60;
/** How far the way it looks has turned since the last picture, in degrees. */
function turnedBy(a: ShotRuntime, b: ShotRuntime): number {
  const way = (shot: ShotRuntime) => [shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z];
  const [p, q] = [way(a), way(b)];
  const dot = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  return (Math.acos(Math.min(1, dot / (Math.hypot(...p) * Math.hypot(...q)))) * 180) / Math.PI;
}

/** Flies a child over the sea with the camera behind them. */
function filmed(child: SeaChild, aspect: number, look: (picture: Picture) => void, from: SeaState = newSea([], 0), most = 90, fps = FPS): void {
  const parade = new Parade(from);
  const camera = new SeaCamera();
  let last: ShotRuntime | null = null;
  fly(child, {
    from,
    fps,
    most,
    look: (sea, _, was) => {
      parade.go(sea, 1 / fps);
      const shot = { ...camera.go(sea, parade.clouds, aspect, 1 / fps, false) };
      look({ sea, was, parade, shot, cut: camera.cut, turned: last ? turnedBy(last, shot) * fps : 0 });
      last = shot;
    },
  });
}

const wide = 844 / 390;
const upright = 390 / 844;
const aspects = [...new Set([...SCREENS.map(([w, h]) => w / h), upright])];
/** One test for each of them, by its name: a whole flight takes a while to look at. */
const eachScreen = it.each(aspects.map((aspect) => [aspect.toFixed(2), aspect] as const));
const inside = ({ x, y, far }: { x: number; y: number; far: number }, edge = 0.95) => far > 1 && Math.abs(x) < edge && Math.abs(y) < edge;
/** Where her middle is drawn, in a loop as well. */
const hers = ({ plane }: SeaState) => {
  const { x, y, z } = planePose(plane);
  return { x, y: y + 0.9, z };
};

/** With everybody behind her, on her way to the great cloud. */
const comingHome = (): SeaState => ({ ...newSea(GUEST_WORLDS, 0), plane: inTheAir({ x: 0, y: 20, z: -130, yaw: 0 }) });

describe("the camera over the sea", () => {
  it.each([
    ["ace", ace, 60],
    ["ace at 30 pictures a second", ace, 30],
    ["keys", keys, 60],
    ["wild", wild(4), 60],
  ] as const)("never whips round: it turns gently, or cuts (%s)", (_, child, fps) => {
    let fastest = 0;
    const cuts: number[] = [];
    filmed(child, wide, ({ cut, turned, sea }) => {
      if (cut) cuts.push(sea.now);
      else fastest = Math.max(fastest, turned);
    }, newSea([], 0), 4, fps);
    expect(fastest).toBeLessThan(125);
    // To the others and back again, and nothing else.
    expect(cuts.length).toBeGreaterThan(1);
    cuts.forEach((at, i) => i > 0 && expect(at - cuts[i - 1]).toBeGreaterThan(1.5));
  });

  it("goes over with her when she is put into another picture, and looks at once at what it is to show", () => {
    // Whichever way she was going before, and so also when it looks the same way as before.
    const from = besideIsland("snow");
    const snow = { ...from.islands.snow, popped: from.islands.snow.popped.map((_, i) => (i === 0 ? null : -9)) };
    for (let a = 0; a < 12; a++) {
      const at = snoreAt("snow", 0, 1 / FPS);
      const start: SeaState = { ...from, plane: inTheAir({ x: at.x, y: at.y - 1, z: at.z, yaw: (a / 12) * TAU }), islands: { ...from.islands, snow } };
      const camera = new SeaCamera();
      camera.go(start, new Parade(start).clouds, wide, 0, false);
      const { state } = tickSea(start, 1 / FPS, null);
      expect(state.show?.kind).toBe("waking");
      camera.go(state, new Parade(state).clouds, wide, 1 / FPS, false);
      expect(camera.cut, `${a}`).toBe(true);
    }
    let shows = 0;
    filmed(ace, wide, ({ sea, was, cut }) => {
      if (sea.show === null || (sea.show.world === was.show?.world && sea.show.kind === was.show.kind)) return;
      shows++;
      expect(cut, `${sea.show.kind} at ${sea.now.toFixed(1)}`).toBe(true);
    }, newSea([], 0), 2);
    expect(shows).toBeGreaterThanOrEqual(4);
    let opened = false;
    filmed(() => null, wide, ({ sea, was, cut }) => {
      // On to the great cloud, that is right ahead: over there it glides.
      if (sea.phase === "round" && was.phase === "flying") expect(cut).toBe(false);
      if (sea.phase !== "opening" || was.phase === "opening") return;
      opened = true;
      expect(cut).toBe(true);
    }, comingHome(), 2);
    expect(opened).toBe(true);
    // Wherever she is on her way round the great cloud when it opens its eyes.
    for (let a = 0; a < 12; a++) {
      const at = (a / 12) * TAU;
      const { ring, high } = RESCUE.great;
      const plane = inTheAir({ x: Math.sin(at) * ring, y: high, z: Math.cos(at) * ring, yaw: at + TAU / 4 });
      const start: SeaState = { ...newSea(GUEST_WORLDS, 0), phase: "round", since: -20, cheers: [-12, -6], turn: 1, plane };
      const camera = new SeaCamera();
      camera.go(start, new Parade(start).clouds, wide, 0, false);
      const { state } = tickSea(start, 1 / FPS, null);
      expect(state.phase).toBe("opening");
      camera.go(state, new Parade(state).clouds, wide, 1 / FPS, false);
      expect(camera.cut, `${a}`).toBe(true);
    }
  });

  it("cuts every time for whoever wants less motion, and never glides", () => {
    const base = comingHome();
    const parade = new Parade(base);
    const camera = new SeaCamera();
    camera.go(base, parade.clouds, wide, 0, true);
    const round: SeaState = { ...base, phase: "round", since: 0 };
    const [first, next] = [0, 1 / FPS].map((dt) => ({ ...camera.go(round, parade.clouds, wide, dt, true) }));
    expect(turnedBy(first, next)).toBeLessThan(0.01);
    expect(first).toEqual({ ...new SeaCamera().go(round, parade.clouds, wide, 0, true) });
    const others = new SeaCamera();
    others.go(base, parade.clouds, wide, 0, false);
    expect({ ...others.go(round, parade.clouds, wide, 0, false) }).not.toEqual(first);
  });

  eachScreen("has Buttercup in the picture, whatever she does (%s)", (_, aspect) => {
    const lost: string[] = [];
    filmed(ace, aspect, ({ sea, shot }) => {
      const at = seen(hers(sea), shot, aspect);
      if (!inside(at)) lost.push(`${sea.show?.kind ?? sea.phase} at ${sea.now.toFixed(1)}: ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
    }, newSea([], 0), 3);
    expect(lost.slice(0, 5)).toEqual([]);
  });

  it("has her in the picture in loops and turns as well", () => {
    const lost: string[] = [];
    filmed(wild(9), wide, ({ sea, shot }) => {
      const { x, y } = seen(hers(sea), shot, wide);
      if (!inside(seen(hers(sea), shot, wide))) lost.push(`${sea.show?.kind ?? sea.phase} at ${sea.now.toFixed(1)}: ${x.toFixed(2)}, ${y.toFixed(2)}, ${sea.plane.y.toFixed(1)} m high, loop ${sea.plane.loop.toFixed(2)}, camera ${shot.y.toFixed(1)} m high`);
    }, newSea([], 0), 4);
    expect(lost.slice(0, 5)).toEqual([]);
  });

  eachScreen("shows a cloud as it wakes, yawns and gets up, with its face (%s)", (_, aspect) => {
    const wrong: string[] = [];
    let watched = 0;
    filmed(ace, aspect, ({ sea, shot, parade }) => {
      const { show, now } = sea;
      if (show?.kind !== "waking") return;
      watched++;
      const cloud = parade.clouds[show.world];
      const face = faceAt(show.world, cloud.boat);
      const [sin, cos] = [Math.sin(cloud.yaw), Math.cos(cloud.yaw)];
      const there = { x: cloud.x + face.x * cos + face.z * sin, y: cloud.y + face.y, z: cloud.z - face.x * sin + face.z * cos };
      const at = seen(there, shot, aspect);
      if (!inside(at, 0.9)) wrong.push(`${show.world}, ${(now - show.since).toFixed(1)} s: ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
      // As it yawns she flies past below, over the water, and not in front of it.
      const her = seen(hers(sea), shot, aspect);
      if (now - show.since < RESCUE.wakes && her.y > at.y - 0.12) wrong.push(`${show.world}, ${(now - show.since).toFixed(1)} s: she is in front of its face`);
      // Its yawn and its smile from the front, and never its back, on its way to the shore and there.
      const away = Math.hypot(shot.x - there.x, shot.z - there.z);
      const front = ((shot.x - there.x) * sin + (shot.z - there.z) * cos) / away;
      const since = now - show.since;
      if (front < (since < RESCUE.wakes ? 0.95 : since < RESCUE.wakes + 0.8 ? 0.6 : since < 4.4 ? 0 : 0.6)) wrong.push(`${show.world}, ${since.toFixed(1)} s: from the side (${front.toFixed(2)})`);
    }, newSea([], 0), 3);
    expect(watched).toBeGreaterThan(200);
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  eachScreen("shows everybody together from the front: the new cloud, its face, and Milo beside it (%s)", (_, aspect) => {
    const wrong: string[] = [];
    let watched = 0;
    filmed(ace, aspect, ({ sea, shot, parade }) => {
      const { show, now } = sea;
      if (show?.kind !== "joining") return;
      watched++;
      const cloud = parade.clouds[show.world];
      const [sin, cos] = [Math.sin(cloud.yaw), Math.cos(cloud.yaw)];
      const tell = (what: string) => wrong.push(`${show.world}, ${(now - show.since).toFixed(1)} s: ${what}`);
      if (!inside(seen(hers(sea), shot, aspect), 0.92)) tell("no Milo");
      // The edges of the deck, and the heads of those on it.
      for (const [dx, dy, dz] of [[4.5, 0, 0], [-4.5, 0, 0], [0, 3, 0], [0, -1, 6]]) {
        const at = seen({ x: cloud.x + dx * cos + dz * sin, y: cloud.y + dy, z: cloud.z - dx * sin + dz * cos }, shot, aspect);
        if (now - show.since > 1.2 && !inside(at)) tell(`the cloud's ${dx}, ${dy}, ${dz} is at ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
      }
      const away = Math.hypot(shot.x - cloud.x, shot.z - cloud.z);
      if (((shot.x - cloud.x) * sin + (shot.z - cloud.z) * cos) / away < 0.6) tell("from the side");
    }, newSea([], 0), 3);
    expect(watched).toBeGreaterThan(400);
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it("goes back and up on the open sea to show the parade, and comes near again at an island", () => {
    const from = newSea(GUEST_WORLDS.slice(0, 8), 0);
    for (const aspect of [wide, upright]) {
      let [open, both, near] = [0, 0, 0];
      const far: string[] = [];
      let alone = 0;
      filmed(ace, aspect, ({ sea, shot, parade }) => {
        const { show, plane, now, target } = sea;
        const off = Math.hypot(shot.x - plane.x, shot.y - plane.y, shot.z - plane.z);
        const left = Math.min(...GUEST_WORLDS.filter((world) => sea.islands[world].stage !== "following").map((world) => wayTo(plane, isletOf(world)).far));
        alone = left < RESCUE.about && !show ? alone + 1 : 0;
        if (alone > 2 * FPS) {
          near++;
          if (off > 14) far.push(`${off.toFixed(0)} m off at ${now.toFixed(1)}`);
        }
        if (show || target === "airfield" || left < 105) return;
        open++;
        const first = GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following").filter((world) => {
          const { x, y, z } = parade.clouds[world];
          return inside(seen({ x, y: y + 0.5, z }, shot, aspect), 1.1);
        });
        if (first.length >= 2) both++;
      }, from, 2.5);
      expect(near, "about an island").toBeGreaterThan(200);
      expect(far.slice(0, 3)).toEqual([]);
      expect(open, "on the open sea").toBeGreaterThan(100);
      expect(both / open, aspect.toFixed(2)).toBeGreaterThan(0.45);
    }
  });

  it.each(aspects.map((aspect) => [aspect.toFixed(2), aspect] as const))("looks back once at every one of them when everybody is with her, and at her with them (%s)", (_, aspect) => {
    for (const world of ["funfair", "forest", "snow", "reef"] as const) {
      const lost = new Map<string, number>();
      let [looked, near, high, low] = [0, 0, -Infinity, Infinity];
      filmed((sea) => (sea.show?.kind === "parade" ? null : ace(sea)), aspect, ({ sea, shot, parade, cut, turned }) => {
        if (sea.show?.kind !== "parade") return;
        if (!cut) expect(turned).toBeLessThan(95);
        if (sea.now - sea.show.since < 1.8) return;
        looked++;
        near = Math.max(near, Math.hypot(shot.x - sea.plane.x, shot.z - sea.plane.z));
        for (const other of [...GUEST_WORLDS, "her"] as const) {
          const at = seen(other === "her" ? hers(sea) : { ...parade.clouds[other], y: parade.clouds[other].y + 0.5 }, shot, aspect);
          if (!inside(at)) lost.set(other, (lost.get(other) ?? 0) + 1);
          [high, low] = [Math.max(high, at.y), Math.min(low, at.y)];
        }
      }, besideIsland(world, GUEST_WORLDS.filter((other) => other !== world)), 4);
      expect(looked, world).toBeGreaterThan(150);
      expect(Object.fromEntries(lost), world).toEqual({});
      // The plate and what is said are at the top.
      expect(high, world).toBeLessThan(0.5);
      expect(low, world).toBeGreaterThan(-0.9);
      expect(near, world).toBeLessThan(130);
    }
  });

  it("shows the great cloud's face as it sleeps, yawns and floats up, and the clouds round it", () => {
    for (const aspect of aspects) {
      const wrong: string[] = [];
      let least = Infinity;
      let since = Infinity;
      let yawned = 0;
      const look = newLook();
      filmed(() => null, aspect, ({ sea, shot, parade }) => {
        const { phase, now } = sea;
        if (phase === "round") since = Math.min(since, now);
        if (now - since < 4) return;
        const opens = phase === "opening" ? now - sea.since : 0;
        if (phase === "done") return;
        if (!inside(seen(hers(sea), shot, aspect))) wrong.push(`${phase} ${opens.toFixed(1)}: no Milo`);
        if (opens > 0) yawned++;
        // In the end there is the airfield before it.
        if (opens > 5 && !inside(seen({ x: 0, y: 2, z: -4 }, shot, aspect))) wrong.push(`${phase} ${opens.toFixed(1)}: no airfield`);
        const { x, y, z } = GREAT_BLANKET[0];
        const [sin, cos] = [Math.sin(parade.great), Math.cos(parade.great)];
        const { up, away: gone } = greatLook(sea, look);
        const face = { x: x * cos + z * sin, y: BOAT.deck + y + up, z: z * cos - x * sin - gone };
        const at = seen(face, shot, aspect);
        if (!inside(at, 0.9)) wrong.push(`${phase} ${opens.toFixed(1)}: ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
        const away = Math.hypot(shot.x - face.x, shot.z - face.z);
        if (((shot.x - face.x) * sin + (shot.z - face.z) * cos) / away < 0.75) wrong.push(`${phase} ${opens.toFixed(1)}: from the side`);
        const others = GUEST_WORLDS.filter((world) => inside(seen({ ...parade.clouds[world], y: parade.clouds[world].y + 1 }, shot, aspect)));
        if (phase === "round") least = Math.min(least, others.length);
      }, newSea(GUEST_WORLDS, 0), 2);
      expect(yawned).toBeGreaterThan(100);
      expect(wrong.slice(0, 3), aspect.toFixed(2)).toEqual([]);
      expect(least, aspect.toFixed(2)).toBeGreaterThanOrEqual(aspect > 1 ? 6 : 3);
    }
  });

  it("is never under water, in a cloud on its island, or in what stands on one", () => {
    const wrong: string[] = [];
    filmed(wild(2), wide, ({ sea, shot }) => {
      if (shot.y < 1.6) wrong.push(`${shot.y.toFixed(1)} m high at ${sea.now.toFixed(1)}`);
      for (const world of GUEST_WORLDS) {
        const { x, z } = isletOf(world);
        const off = Math.hypot(shot.x - x, shot.z - z);
        if (sea.islands[world].stage === "asleep" && off < 19 && shot.y < BOAT.deck + 3) wrong.push(`in the cloud on ${world}`);
        if (off < 5 && shot.y < 15) wrong.push(`in the middle of ${world}`);
      }
      if (Math.hypot(shot.x - HOME_ISLET.x, shot.z - HOME_ISLET.z) < 30 && shot.y < 15) wrong.push("in the great cloud");
    }, newSea([], 0), 6);
    expect([...new Set(wrong)].slice(0, 5)).toEqual([]);
  });

  it("is not in a cloud, nor in a tower, wherever she may be and whichever way she goes", () => {
    const rng = createRng(7);
    const wrong: string[] = [];
    let flown = 0;
    let passed = 0;
    for (const aspect of [wide, upright])
      for (const many of [0, 1, 3, 8, 17]) {
        const home = new Set<string>(GUEST_WORLDS.slice(0, many));
        const base = newSea(GUEST_WORLDS.slice(0, many), 0);
        const { clouds } = new Parade(base);
        const lids = [HOME_ISLET, ...ISLETS].filter(({ world }) => !home.has(world));
        const marks = GUEST_WORLDS.map((world) => ({ world, x: isletOf(world).x + LANDMARKS[world].x, z: isletOf(world).z + LANDMARKS[world].z, radius: LANDMARKS[world].radius, top: LANDMARKS[world].top }));
        for (let i = 0; i < 1800; i++) {
          const [at, far, y, yaw] = [rng() * TAU, Math.sqrt(rng()) * 300, randRange(rng, 3, 30), rng() * TAU];
          let [x, z] = [Math.sin(at) * far, Math.cos(at) * far];
          // Now and then right past something tall, so that it is where the camera might be.
          const tall = i % 6 === 0 ? marks[Math.floor(rng() * marks.length)] : null;
          if (tall) {
            const past = randRange(rng, 5, 44);
            [x, z] = [tall.x + Math.sin(yaw) * past, tall.z + Math.cos(yaw) * past];
          }
          // Only where she can be: over every cloud, there and where she comes from, and clear of what sticks out of them.
          const [bx, bz] = [x - Math.sin(yaw) * 8, z - Math.cos(yaw) * 8];
          if (lids.some((islet) => y < lidHeight(islet, Math.hypot(x - islet.x, z - islet.z)) + 2 || y + 5 < lidHeight(islet, Math.hypot(bx - islet.x, bz - islet.z)) + 2)) continue;
          if (marks.some((mark) => y < mark.top + 2 && Math.hypot(x - mark.x, z - mark.z) < mark.radius + 2)) continue;
          flown++;
          if (tall) passed++;
          const shot = new SeaCamera().go({ ...base, plane: inTheAir({ x, y, z, yaw }) }, clouds, aspect, 0, false);
          for (const islet of lids) if (shot.y < lidHeight(islet, Math.hypot(shot.x - islet.x, shot.z - islet.z))) wrong.push(`${many} home: in the cloud over ${islet.world}, ${shot.y.toFixed(1)} m high`);
          for (const mark of marks) if (shot.y < mark.top && Math.hypot(shot.x - mark.x, shot.z - mark.z) < mark.radius - 1) wrong.push(`${many} home: in ${LANDMARKS[mark.world].says}, ${shot.y.toFixed(1)} m high`);
        }
      }
    expect(flown).toBeGreaterThan(12_000);
    expect(passed).toBeGreaterThan(1500);
    expect(wrong).toEqual([]);
  });

  it("looks the way she flies while the child steers", () => {
    let worst = 0;
    filmed(keys, wide, ({ sea, shot, was }) => {
      if (sea.show || was.show || sea.phase !== "flying") return;
      worst = Math.max(worst, Math.abs(angleDelta(sea.plane.yaw, Math.atan2(shot.lookX - shot.x, shot.lookZ - shot.z))));
    }, besideIsland("beach"), 0.5);
    expect(worst).toBeLessThan(0.75);
    // Her nose leads in a turn, and the picture comes after it.
    expect(worst).toBeGreaterThan(0.15);
  });

  it("starts right behind her", () => {
    const sea = newSea([], 0);
    const camera = new SeaCamera();
    const shot = camera.go(sea, new Parade(sea).clouds, wide, 1 / 60, false);
    expect(camera.cut).toBe(true);
    expect(Math.hypot(shot.x - sea.plane.x, shot.z - sea.plane.z)).toBeLessThan(12);
  });
});
