import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { dealSparks, lampsNow, linksLeft, METAL, pressSparks, SPARK_THINGS, sparksHint, sparksNow, startSparks, tickSparks, touchPlace, WIRE_EDGES, WIRE_NODES, type SparkState } from "@/game/logic/brightSparks";
import { startCity } from "@/game/logic/cityGames";
import { byKeys, playCity } from "@/test/cityGames";
import { bounds, corners } from "@/test/models";
import type { LightPiece } from "./lights";
import { sparkSpot, SWITCH, wireMiddle } from "./play";
import { ARM_OPEN, GAP } from "./sparkPieces";
import { drawSparks, newSparksView, SPARK_PIECES, sparksGlow, type SparkPiece, type SparksView } from "./sparksView";

interface Drawn<Name extends string> {
  piece: Name;
  /** On the board: across from its middle, up from its lower edge, and out from its face. */
  x: number;
  y: number;
  off: number;
  /** How long and how high it is drawn, and how far it is turned against the way a clock goes. */
  long: number;
  high: number;
  angle: number;
  tint: THREE.Color | null;
}

function look(state: SparkState | null, view: SparksView = newSparksView(), dt = 0, time = 0, still = false) {
  const foot = sparkSpot(0, 0, 0);
  const into =
    <Name extends string>(all: Drawn<Name>[]) =>
    (piece: Name, matrix: THREE.Matrix4, tint?: THREE.Color) => {
      const [at, turned, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
      matrix.decompose(at, turned, size);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(turned);
      all.push({ piece, x: at.x - foot.x, y: at.y - foot.y, off: at.z - foot.z, long: size.x, high: size.y, angle: Math.atan2(right.y, right.x), tint: tint ? tint.clone() : null });
    };
  const [things, lights]: [Drawn<SparkPiece>[], Drawn<LightPiece>[]] = [[], []];
  drawSparks(into(things), into(lights), state, view, dt, time, still);
  return { things, lights };
}
const seen = (...args: Parameters<typeof look>) => look(...args).things;
const of = <Name extends string>(all: readonly Drawn<Name>[], ...pieces: Name[]) => all.filter((one) => pieces.includes(one.piece));
const bright = (tint: THREE.Color | null) => (tint ? Math.max(tint.r, tint.g, tint.b) : 0);
const DT = 1 / 60;

/** A board with everything as the help says, up to the big switch. */
function solved(round: number, seed: number, turn = 0): SparkState {
  let state = { ...startSparks(round, seed, 0), turn, board: dealSparks(round, seed, turn) };
  state = { ...state, closed: state.board.start, slots: state.board.places.map(() => null), known: state.board.things.map(() => null) };
  for (let i = 0; i < 20; i++) {
    const hint = sparksHint(state);
    if (hint.kind === "go") return state;
    if (hint.kind === "place") state = touchPlace(state, hint.place).state;
    else state = { ...state, slots: state.slots.map((was, place) => (place === state.slots.indexOf(null) ? hint.thing : was)) };
  }
  throw new Error("never ready");
}
/** Throws the big switch and tells of every frame until the board has been looked at. */
function run(start: SparkState, each: (state: SparkState, drawn: ReturnType<typeof look>) => void, view = newSparksView()): SparkState {
  let state = pressSparks(start, "go").state;
  look(start, view, DT);
  for (let t = start.time + DT; state.phase === "run"; t += DT) {
    state = tickSparks(state, t).state;
    each(state, look(state, view, DT, t));
  }
  return state;
}

describe("Greta's board as it is drawn", () => {
  it("never needs more pieces than there are, whatever is on it", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 40; seed++) {
        for (let turn = 0; turn < 3; turn++) {
          const start = solved(round, seed * 409, turn);
          const { things, lights } = look({ ...pressSparks(start, "go").state, gone: 60 });
          for (const [piece, { most }] of Object.entries(SPARK_PIECES)) expect(of(things, piece as SparkPiece).length, `${piece} in round ${round}`).toBeLessThanOrEqual(most);
          expect(lights.length).toBeLessThan(10);
        }
      }
    }
  });

  it("has wire along every stretch that is whole, and up to the posts of every place that is the child's", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 25; seed++) {
        const state = startSparks(round, seed * 53, 0);
        const { battery, wires, places, lamps } = state.board;
        const drawn = of(seen(state), "wire").map((wire) => {
          const [dx, dy] = [(Math.cos(wire.angle) * wire.long) / 2, (Math.sin(wire.angle) * wire.long) / 2];
          return [{ x: wire.x - dx, y: wire.y - dy }, { x: wire.x + dx, y: wire.y + dy }];
        });
        /** Whether there is wire at a spot of the board. */
        const wired = (x: number, y: number) => drawn.some(([a, b]) => x > Math.min(a.x, b.x) - 0.02 && x < Math.max(a.x, b.x) + 0.02 && y > Math.min(a.y, b.y) - 0.02 && y < Math.max(a.y, b.y) + 0.02);
        WIRE_EDGES.forEach(([p, q], edge) => {
          const [a, b] = [WIRE_NODES[p], WIRE_NODES[q]];
          const long = Math.hypot(b.x - a.x, b.y - a.y);
          const along = (at: number) => wired(a.x + ((b.x - a.x) * at) / long, a.y + ((b.y - a.y) * at) / long);
          const whole = edge === battery || wires.includes(edge) || lamps.some((lamp) => lamp.edge === edge);
          const mine = places.includes(edge);
          expect(along(long * 0.12), `${edge}`).toBe(whole || mine);
          expect(along(long * 0.88), `${edge}`).toBe(whole || mine);
          expect(along(long / 2), `${edge}`).toBe(whole);
          if (mine) {
            expect(along(long / 2 - GAP - 0.04)).toBe(true);
            expect(along(long / 2 - GAP + 0.06)).toBe(false);
          }
        });
        // A knot wherever wire ends or meets, and nowhere else.
        const used = new Set([battery, ...wires, ...places, ...lamps.map((lamp) => lamp.edge)].flatMap((edge) => WIRE_EDGES[edge]));
        expect(of(seen(state), "knot")).toHaveLength(used.size);
      }
    }
  });

  it("has a patch and two posts for each place, in line with its wires, and a ring round the one picked out", () => {
    const state = startSparks(1, 5, 0);
    const all = seen({ ...state, pick: 2 });
    expect(of(all, "patch").map((one) => [one.x, one.y])).toEqual(state.board.places.map((edge) => [expect.closeTo(wireMiddle(edge).x, 5), expect.closeTo(wireMiddle(edge).y, 5)]));
    const posts = of(all, "post");
    expect(posts).toHaveLength(state.board.places.length * 2);
    state.board.places.forEach((edge, i) => {
      const { x, y, up } = wireMiddle(edge);
      for (const [k, side] of [-1, 1].entries()) {
        const post = posts[i * 2 + k];
        expect([post.x, post.y]).toEqual([expect.closeTo(x + (up ? 0 : side * GAP), 5), expect.closeTo(y + (up ? side * GAP : 0), 5)]);
      }
    });
    const { x, y } = wireMiddle(state.board.places[2]);
    expect(of(all, "gapRing").map((one) => [one.x, one.y])).toEqual([[expect.closeTo(x, 5), expect.closeTo(y, 5)]]);
    // In the second round it is in the box that something is picked out; and while a spark runs, nowhere.
    expect(of(seen(startSparks(2, 5, 0)), "gapRing")).toHaveLength(0);
    expect(of(seen(pressSparks(state, "go").state), "gapRing")).toHaveLength(0);
  });

  it("puts a link in each gap that has one, and has the others hanging beside the big switch", () => {
    for (let seed = 1; seed < 12; seed++) {
      for (let turn = 0; turn < 3; turn++) {
        const board = dealSparks(1, seed * 7, turn);
        let state: SparkState = { ...startSparks(1, 1, 0), turn, board, closed: board.start };
        for (const place of [0, 1]) {
          state = touchPlace(state, place).state;
          const links = of(seen(state), "link");
          expect(links).toHaveLength(board.links);
          const inGaps = links.filter((link) => link.long > 0.99);
          expect(inGaps.map((link) => [link.x, link.y])).toEqual(board.places.slice(0, place + 1).map((edge) => [expect.closeTo(wireMiddle(edge).x, 5), expect.closeTo(wireMiddle(edge).y, 5)]));
          for (const [i, link] of inGaps.entries()) expect(Math.abs(Math.sin(link.angle))).toBeCloseTo(wireMiddle(board.places[i]).up ? 1 : 0, 5);
          const spare = links.filter((link) => link.long < 0.99);
          expect(spare).toHaveLength(linksLeft(state));
          // On the leaf, one beside or under the other, between the lever and the picture.
          for (const [i, link] of spare.entries()) {
            expect(Math.abs(link.x - SWITCH.x)).toBeLessThan(0.36);
            expect(link.y).toBeGreaterThan(SWITCH.y + 1.05);
            expect(link.y).toBeLessThan(SWITCH.goals[0] - SWITCH.goal - 0.08);
            // One under the other with a space between, so that they can be counted: side by side they look like one long bar.
            for (const other of spare.slice(0, i)) expect(Math.abs(other.y - link.y)).toBeGreaterThan(0.24);
          }
        }
      }
    }
  });

  it("lays the thing that the child chose in its gap, and no other", () => {
    let shown = 0;
    for (let seed = 1; seed < 40; seed++) {
      const start = startSparks(2, seed * 17, 0);
      expect(seen(start).filter((one) => one.piece.startsWith("thing:"))).toHaveLength(0);
      start.board.things.forEach((kind, i) => {
        const laid = seen({ ...start, slots: start.slots.map((was, place) => (place === 0 ? i : was)) }).filter((one) => one.piece.startsWith("thing:"));
        expect(laid.map((one) => one.piece)).toEqual([`thing:${kind}`]);
        expect(laid[0].x).toBeCloseTo(wireMiddle(start.board.places[0]).x, 5);
        expect(laid[0].y).toBeCloseTo(wireMiddle(start.board.places[0]).y, 5);
        shown++;
      });
    }
    expect(shown).toBeGreaterThan(80);
    expect(Object.keys(SPARK_PIECES).filter((name) => name.startsWith("thing:"))).toHaveLength(SPARK_THINGS.length);
  });

  it("moves the arm of a switch over when it is closed or opened, and has it at rest there soon after", () => {
    const start = startSparks(3, 9, 0);
    const view = newSparksView();
    const armOf = (state: SparkState, dt = DT) => of(seen(state, view, dt), "arm")[0];
    const { x, y, up } = wireMiddle(start.board.places[0]);
    const line = up ? Math.PI / 2 : 0;
    const was = armOf(start);
    // It turns on the post at its left, or on the lower one.
    expect([was.x, was.y]).toEqual([expect.closeTo(x - (up ? 0 : GAP), 5), expect.closeTo(y - (up ? GAP : 0), 5)]);
    expect(was.angle - line).toBeCloseTo(start.closed[0] ? 0 : ARM_OPEN, 5);
    const other = touchPlace(start, 0).state;
    const on = armOf(other);
    expect(Math.abs(on.angle - was.angle)).toBeGreaterThan(0.01);
    expect(Math.abs(on.angle - was.angle)).toBeLessThan(ARM_OPEN * 0.6);
    for (let i = 0; i < 40; i++) armOf(other);
    expect(armOf(other).angle - line).toBeCloseTo(other.closed[0] ? 0 : ARM_OPEN, 2);
  });

  it("has the battery the right way round: its plus at the knot the spark leaves by", () => {
    const found = new Set<number>();
    for (let seed = 1; seed < 20; seed++) {
      const state = startSparks(1, seed, 0);
      const [battery] = of(seen(state), "battery");
      const { x, y } = wireMiddle(state.board.battery);
      expect([battery.x, battery.y]).toEqual([expect.closeTo(x, 5), expect.closeTo(y, 5)]);
      expect(Math.sign(Math.cos(battery.angle))).toBe(Math.sign(WIRE_NODES[state.board.plus].x - x));
      found.add(state.board.plus);
    }
    expect(found.size).toBe(2);
  });
});

describe("a spark on its way", () => {
  it("is where the rules have it, over a golden wire that ends where it is", () => {
    for (const [round, seed] of [[1, 3], [2, 4], [3, 6]] as const) {
      let frames = 0;
      run(solved(round, seed), (state, { things, lights }) => {
        const sparks = sparksNow(state);
        const drawn = of(things, "spark");
        const out = sparks.filter((spark) => !spark.home);
        expect(drawn).toHaveLength(out.length);
        out.forEach((spark, i) => expect([drawn[i].x, drawn[i].y]).toEqual([expect.closeTo(spark.x, 5), expect.closeTo(spark.y, 5)]));
        // Each has its glow with it.
        for (const spark of out) expect(lights.some((light) => light.piece === "glow" && Math.hypot(light.x - spark.x, light.y - spark.y) < 1e-4 && bright(light.tint) > 0.4)).toBe(true);
        // The light is laid over all of the spark: what sticks out through it looks grey.
        for (const light of lights) for (const spark of drawn) expect(light.off).toBeGreaterThan(spark.off + bounds(corners(SPARK_PIECES.spark.build())).max.z);
        const long = of(things, "trail").reduce((sum, one) => sum + one.long, 0);
        const wanted = state.paths.reduce((sum, path) => sum + Math.min(state.gone, path.end), 0);
        expect(long).toBeCloseTo(wanted, 4);
        frames++;
      });
      expect(frames).toBeGreaterThan(60);
    }
  });

  it("stops before a gap, and leaves the wire beyond it as it was", () => {
    const start = startSparks(1, 21, 0);
    const done = run(start, () => {});
    const [path] = done.paths;
    expect(path.stop).not.toBeNull();
    const { things } = look(done);
    const [spark] = of(things, "spark");
    const { x, y } = wireMiddle(start.board.places[path.stop!.place]);
    expect(Math.hypot(spark.x - x, spark.y - y)).toBeCloseTo(0.28, 2);
    expect(of(things, "trail").reduce((sum, one) => sum + one.long, 0)).toBeCloseTo(path.end, 4);
  });

  it("lights its lamp when it is home, softly, and no other: the lamp the rules have lit is the one with rays", () => {
    for (const [round, seed] of [[1, 3], [3, 8], [3, 12], [3, 19]] as const) {
      const view = newSparksView();
      const steps: number[] = [];
      let most = 0;
      const start = solved(round, seed);
      const done = run(
        start,
        (state, { things, lights }) => {
          const home = lampsNow(state);
          for (const { id, lit } of home) {
            const { x, y } = wireMiddle(state.board.lamps.find((lamp) => lamp.id === id)!.edge);
            expect(of(things, id, `${id}Lit`)).toHaveLength(1);
            const glow = lights.filter((light) => Math.hypot(light.x - x, light.y - y) < 1e-4 && light.long > 0.9).reduce((sum, light) => sum + bright(light.tint), 0);
            if (!lit) expect(glow).toBe(0);
            else if (id === home.find((one) => one.lit)!.id) {
              steps.push(glow - most);
              most = Math.max(most, glow);
            }
          }
        },
        view,
      );
      expect(most).toBeGreaterThan(0.3);
      // It comes up over a good part of a second, and is never all at once there.
      expect(Math.max(...steps)).toBeLessThan(most * 0.25);
      const { things } = look(done, view, DT, 9);
      for (const { id, lit } of lampsNow(done)) expect(of(things, `${id}Lit`)).toHaveLength(lit ? 1 : 0);
      if (round === 3) expect(lampsNow(done).filter((lamp) => lamp.lit).map((lamp) => lamp.id)).toEqual(start.board.wish);
    }
  });

  it("leaves no glow behind on a lamp that is put away, for the next board that it is on", () => {
    const view = newSparksView();
    const done = run(solved(3, 8), () => {}, view);
    const shone = done.board.wish!.filter((id) => id !== "lamp")[0];
    const { x, y } = wireMiddle(done.board.lamps.find((lamp) => lamp.id === shone)!.edge);
    const glows = (state: SparkState) => look(state, view, DT).lights.filter((light) => Math.hypot(light.x - x, light.y - y) < 1e-4);
    expect(glows(done).length).toBeGreaterThan(0);
    // The first round has the bulb alone.
    look(startSparks(1, 3, 0), view, DT);
    expect(glows(solved(3, 8))).toHaveLength(0);
  });

  it("is set off by the lever, which goes over from the left to the right and comes back for the next board", () => {
    const start = solved(1, 3);
    const view = newSparksView();
    const leverOf = (state: SparkState | null) => of(seen(state, view, DT), "lever")[0];
    expect([leverOf(start).x, leverOf(start).y]).toEqual([expect.closeTo(SWITCH.x, 5), expect.closeTo(SWITCH.y, 5)]);
    // Turned against the way a clock goes is over to the left.
    expect(leverOf(start).angle).toBeCloseTo(SWITCH.swing, 5);
    const thrown = pressSparks(start, "go").state;
    const angles = Array.from({ length: 30 }, () => leverOf(thrown).angle);
    expect(angles[0]).toBeLessThan(SWITCH.swing);
    expect(angles[0]).toBeGreaterThan(0);
    expect(angles[29]).toBeCloseTo(-SWITCH.swing, 1);
    for (let i = 0; i < 60; i++) leverOf(start);
    expect(leverOf(start).angle).toBeCloseTo(SWITCH.swing, 2);
  });
});

describe("what is to light", () => {
  it("is shown in pictures over the big switch: the very lamps that the round asks for", () => {
    for (let seed = 1; seed < 40; seed++) {
      for (let turn = 0; turn < 3; turn++) {
        for (const round of [1, 2, 3]) {
          const board = dealSparks(round, seed * 11, turn);
          const goals = seen({ ...startSparks(round, 1, 0), turn, board, closed: board.start, slots: board.places.map(() => null) }).filter((one) => one.piece.startsWith("goal:"));
          const wanted = round === 3 ? board.lamps.map(({ id }) => `goal:${id}:${board.wish!.includes(id) ? "lit" : "dark"}`) : [`goal:lamp:${board.dark ? "dark" : "lit"}`];
          expect(goals.map((one) => one.piece)).toEqual(wanted);
          goals.forEach((one, i) => expect([one.x, one.y, one.long]).toEqual([expect.closeTo(SWITCH.x, 5), expect.closeTo(SWITCH.goals[i], 5), expect.closeTo(SWITCH.goal, 5)]));
        }
      }
    }
  });
});

describe("the light that helps on Greta's board", () => {
  it("is there only once the next step is lit: on the place that the words mean, or on the big switch", () => {
    for (const round of [1, 3]) {
      const start = startSparks(round, 21, 0);
      expect(sparksGlow(start)).toBeNull();
      const hint = sparksHint(start);
      if (hint.kind !== "place") throw new Error("nothing to touch");
      const { x, y } = wireMiddle(start.board.places[hint.place]);
      const glow = sparksGlow({ ...start, lit: true, pick: (hint.place + 1) % start.board.places.length })!;
      expect([glow.x, glow.y]).toEqual([expect.closeTo(x, 5), expect.closeTo(y, 5)]);
      expect(glow.size).toBeGreaterThan(1.6);
      const ready = sparksGlow({ ...solved(round, 21), lit: true })!;
      expect(ready.x).toBeCloseTo(SWITCH.x, 5);
      expect(Math.abs(ready.y - SWITCH.y)).toBeLessThan(0.6);
      expect(sparksGlow({ ...solved(round, 21), lit: true, phase: "run" })).toBeNull();
    }
    // A thing out of the box is lit among the buttons, and not on the board, also when it is to go where a wrong one lies.
    const box = { ...startSparks(2, 21, 0), lit: true };
    expect(sparksGlow(box)).toBeNull();
    const wrong = box.board.things.findIndex((thing) => !METAL.has(thing));
    expect(sparksGlow({ ...box, slots: [wrong] })).toBeNull();
    // One that is to come out again, for a thing would go in the gap after it, is lit where it lies.
    const board = dealSparks(2, 21, 1);
    const other = board.things.findIndex((thing) => !METAL.has(thing));
    const { x } = wireMiddle(board.places[0]);
    expect(sparksGlow({ ...box, turn: 1, board, slots: [other, null] })!.x).toBeCloseTo(x, 5);
  });
});

describe("the board when nobody plays at it", () => {
  it("sends a spark round now and then, which lights the lamp until the next one sets out", () => {
    const view = newSparksView();
    let [running, lit, dark] = [0, 0, 0];
    for (let t = 0; t < 40; t += 0.05) {
      const all = seen(null, view, 0.05, t);
      if (of(all, "spark").length > 0) running++;
      if (of(all, "lampLit").length > 0) lit++;
      else dark++;
      expect(of(all, "gapRing")).toHaveLength(0);
      expect(of(all, "wire").length).toBeGreaterThan(5);
    }
    expect(running).toBeGreaterThan(100);
    expect(lit).toBeGreaterThan(200);
    expect(dark).toBeGreaterThan(100);
  });

  it("stands with its lamp lit and no spark where nothing is to move", () => {
    const [now, later] = [look(null, newSparksView(), 0.05, 3, true), look(null, newSparksView(), 0.05, 8.3, true)];
    expect(of(now.things, "spark")).toHaveLength(0);
    expect(of(now.things, "lampLit")).toHaveLength(1);
    expect(now).toEqual(later);
  });

  it("begins a game with nothing left over from it", () => {
    const view = newSparksView();
    for (let t = 0; t < 12; t += 0.05) look(null, view, 0.05, t);
    const start = startSparks(1, 4, 0);
    for (let i = 0; i < 60; i++) look(start, view, DT, 12 + i * DT);
    const { things, lights } = look(start, view, DT, 14);
    expect(lights).toHaveLength(0);
    expect(of(things, "lampLit", "spark", "trail")).toHaveLength(0);
  });
});

describe("Bright Sparks played through", () => {
  it("is drawn from whatever state the game is in", () => {
    for (const round of [1, 2, 3] as const) {
      const view = newSparksView();
      let looked = 0;
      playCity(startCity("wiring", round, 5, 0), 60, (game) => {
        if (game.id === "wiring") {
          expect(look(game.state, view, 0.4, looked).things.length).toBeGreaterThan(20);
          looked++;
        }
        return byKeys(game);
      });
      expect(looked).toBeGreaterThan(10);
    }
  });
});
