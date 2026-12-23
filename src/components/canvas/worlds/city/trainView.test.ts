import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { arrowsNow, dealGears, GEARS, gearsNow, pressGears, putGear, sayWay, startGears, tickGears, type GearState } from "@/game/logic/gearTrain";
import { GEAR_BOARD } from "@/game/world/city/sites";
import { byKeys, playCity } from "@/test/cityGames";
import { startCity } from "@/game/logic/cityGames";
import { cogReach } from "./cogs";
import { GEAR_SIZES, OFF } from "./gearPieces";
import { benchSights, boardSpot, PRIZE_X } from "./play";
import { drawTrain, newTrainView, trainGlow, TRAIN_PIECES, type TrainPiece, type TrainView } from "./trainView";

interface Drawn {
  piece: TrainPiece;
  /** On the board: across from its middle, up from its lower edge, and out from its face. */
  x: number;
  y: number;
  off: number;
  size: number;
  long: number;
  /** How far it is turned on the board, against the way a clock goes. */
  angle: number;
  /** How far its front looks towards the child: 1 is straight at them. */
  faces: number;
}

function seen(state: GearState | null, view: TrainView = newTrainView(), dt = 0, time = 0, still = false): Drawn[] {
  const all: Drawn[] = [];
  const foot = boardSpot(0, 0, 0);
  drawTrain(
    (piece, matrix) => {
      const [at, turned, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
      matrix.decompose(at, turned, size);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(turned);
      all.push({ piece, x: at.x - foot.x, y: at.y - foot.y, off: at.z - foot.z, size: size.x, long: size.y, angle: Math.atan2(right.y, right.x), faces: new THREE.Vector3(0, 0, 1).applyQuaternion(turned).z });
    },
    state,
    view,
    dt,
    time,
    still,
  );
  return all;
}

const of = (all: readonly Drawn[], ...pieces: TrainPiece[]) => all.filter((one) => pieces.includes(one.piece));
const cogs = (all: readonly Drawn[]) => of(all, "cog8", "cog12", "cog16", "cog32");
const teethOf = (piece: TrainPiece) => Number(piece.slice(3));
const same = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const DT = 1 / 60;

/** Turns the handle and tells of every frame until the train has stopped and been looked at. */
function run(start: GearState, each: (state: GearState, all: Drawn[]) => void, view = newTrainView()) {
  let state = pressGears(start, "go").state;
  seen(start, view, DT);
  for (let t = start.time + DT; state.phase === "run"; t += DT) {
    state = tickGears(state, t).state;
    each(state, seen(state, view, DT, t));
  }
  return state;
}
/** The board with every gear of the child's right. */
const solved = (round: number, seed: number): GearState => {
  const start = startGears(round, seed, 0);
  return { ...start, gears: start.board.right };
};

describe("Gordon's board as it is drawn", () => {
  it("never needs more pieces than there are", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 80; seed++) {
        for (let turn = 0; turn < 3; turn++) {
          const board = dealGears(round, seed * 409, turn);
          for (const gears of [board.teeth, board.right]) {
            const all = seen({ ...startGears(round, 1, 0), turn, board, gears, pick: board.open[0] ?? 0, rings: 4, rounds: 4, guess: 1 });
            for (const [piece, { most }] of Object.entries(TRAIN_PIECES)) expect(of(all, piece as TrainPiece).length, `${piece} in round ${round}`).toBeLessThanOrEqual(most);
          }
        }
      }
    }
  });

  it("has every gear where the rules have it, of its size, and turned as far as they say", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 30; seed++) {
        const state = { ...solved(round, seed * 53), gone: 3.7 };
        const drawn = cogs(seen(state));
        const wanted = gearsNow(state);
        expect(drawn).toHaveLength(wanted.length);
        drawn.forEach((one, i) => {
          expect(teethOf(one.piece)).toBe(wanted[i].teeth);
          expect(one.x).toBeCloseTo(wanted[i].x, 5);
          expect(one.y).toBeCloseTo(wanted[i].y, 5);
          expect(one.off).toBeCloseTo(OFF.gear, 5);
          expect(same(one.angle, wanted[i].angle)).toBeLessThan(1e-4);
          expect(one.faces).toBeCloseTo(1, 5);
        });
        // The handle is on the first, and goes round with it.
        const [crank] = of(seen(state), "crank");
        expect([crank.x, crank.y]).toEqual([drawn[0].x, drawn[0].y]);
        expect(same(crank.angle, drawn[0].angle)).toBeLessThan(1e-4);
      }
    }
  });

  it("shows an empty peg where a gear is wanted, and a ring round the one that is picked out, as wide as what is on it", () => {
    const start = startGears(1, 11, 0);
    const peg = start.board.pegs[start.pick];
    const all = seen(start);
    expect(of(all, "peg").map((one) => [one.x, one.y])).toEqual(start.board.open.map((i) => [expect.closeTo(start.board.pegs[i].x, 5), expect.closeTo(start.board.pegs[i].y, 5)]));
    expect(of(all, "ring0")).toHaveLength(1);
    expect(of(all, "ring0")[0].x).toBeCloseTo(peg.x, 5);
    for (const teeth of [8, 12, 16] as const) {
      const on = seen(putGear(start, teeth).state);
      expect(of(on, `ring${teeth}`)).toHaveLength(1);
      expect(of(on, "ring0")).toHaveLength(0);
      expect(of(on, "peg")).toHaveLength(start.board.open.length - 1);
    }
    // With the gears turning, or with nothing to pick, there is no ring.
    const rings = ["ring0", "ring8", "ring12", "ring16", "ring32"] as const;
    expect(of(seen(pressGears(start, "go").state), ...rings)).toHaveLength(0);
    expect(of(seen(startGears(2, 11, 0)), ...rings)).toHaveLength(0);
  });

  it("leans a gear that is too big against the others, in front of them all", () => {
    let found = 0;
    for (let seed = 1; seed < 60; seed++) {
      const start = startGears(1, seed * 17, 0);
      if (start.board.right[start.pick] === 16) continue;
      const state = putGear(start, 16).state;
      const at = gearsNow(state)[start.pick];
      if (at.sits) continue;
      found++;
      const big = cogs(seen(state)).find((one) => Math.abs(one.x - at.x) < 1e-5 && one.piece === "cog16")!;
      expect(big.off).toBeGreaterThan(OFF.gear + 0.25);
      expect(big.faces).toBeLessThan(0.995);
      expect(big.faces).toBeGreaterThan(0.9);
    }
    expect(found).toBeGreaterThan(5);
  });

  it("says which way each gear turns, as many of them as the rules say, the way it is then seen to turn", () => {
    for (let seed = 1; seed < 20; seed++) {
      const start = startGears(2, seed * 71, 0);
      const all = start.board.teeth.length;
      const arrows = (drawn: readonly Drawn[]) => of(drawn, "clockwise", "against");
      const turned = gearsNow({ ...start, gone: 0.1 }).map((gear, i) => Math.sin(gear.angle - gearsNow(start)[i].angle));
      expect(arrows(seen(start))).toHaveLength(1);
      expect(of(seen(start), "question")).toHaveLength(1);
      const last = gearsNow(start)[all - 1];
      expect(of(seen(start), "question")[0].x).toBeCloseTo(last.x, 5);
      let most = 0;
      run(sayWay(start, 1).state, (state, drawn) => {
        const shown = arrows(drawn);
        expect(shown).toHaveLength(arrowsNow(state));
        most = Math.max(most, shown.length);
        for (const one of shown) {
          const i = gearsNow(state).findIndex((gear) => Math.hypot(gear.x - one.x, gear.y - one.y) < 1e-4);
          // Against the way a clock goes an angle grows.
          expect(one.piece).toBe(turned[i] < 0 ? "clockwise" : "against");
          // Over the handle's arm, so that the one that everything goes by is never hidden, and no wider than its gear.
          expect(one.off).toBeGreaterThan(OFF.crank + 0.14);
          expect(one.size).toBeGreaterThan(0.28);
          expect(one.size).toBeLessThan(cogReach(gearsNow(state)[i].teeth, GEARS.per).root + 0.01);
        }
      });
      expect(most).toBe(all);
    }
  });

  it("shows on the last gear what the child has said, until it is seen to turn", () => {
    const start = startGears(2, 5, 0);
    const last = gearsNow(start)[start.board.teeth.length - 1];
    for (const way of [1, -1] as const) {
      const said = sayWay(start, way).state;
      const [mine] = of(seen(said), way === 1 ? "clockwiseSaid" : "againstSaid");
      expect([mine.x, mine.y]).toEqual([expect.closeTo(last.x, 5), expect.closeTo(last.y, 5)]);
      expect(of(seen(said), "question")).toHaveLength(0);
      const after = run(said, () => {});
      expect(of(seen(after), "clockwiseSaid", "againstSaid", "question")).toHaveLength(0);
    }
  });

  it("rings its bell with the pin of the last gear, which comes by as often as the rules count", () => {
    const counts = new Set<number>();
    for (let seed = 1; seed < 14; seed++) {
      for (const teeth of [8, 16, 32]) {
        const start = putGear(startGears(3, seed * 97, 0), teeth).state;
        const gear = gearsNow(start)[start.gears.length - 1];
        const reach = cogReach(teeth, GEARS.per).tip;
        let passes = 0;
        let near = true;
        let rung = 0;
        const view = newTrainView();
        for (let i = 0; i < 60; i++) seen(start, view, DT);
        run(
          start,
          (state, all) => {
            const [bell] = of(all, "bell");
            const [pin] = of(all, "pin");
            // It hangs just over the gear, whatever its size.
            expect(bell.x).toBeCloseTo(gear.x, 1);
            expect(bell.y - gear.y - reach).toBeGreaterThan(0.45);
            expect(bell.y - gear.y - reach).toBeLessThan(0.75);
            expect(Math.hypot(pin.x - gear.x, pin.y - gear.y)).toBeCloseTo(reach - 0.05, 1);
            const by = Math.hypot(pin.x - bell.x, pin.y - gear.y - reach) < 0.24;
            if (by && !near) passes++;
            near = by;
            rung = state.rings;
          },
          view,
        );
        expect(passes, `${teeth} teeth`).toBe(rung);
        counts.add(rung);
      }
    }
    expect([...counts].sort()).toEqual([0, 1, 2, 4]);
  });

  it("swings the bell when it rings, and shows by pictures how often it is to and how often it has", () => {
    const start = solved(3, 31);
    const { wish } = start.board;
    const [turns, rings] = [wish!.turns, wish!.rings];
    const view = newTrainView();
    expect(of(seen(start, view), "bellOff")).toHaveLength(rings);
    expect(of(seen(start, view), "handleOff")).toHaveLength(turns);
    let swung = 0;
    const done = run(
      start,
      (state, all) => {
        expect(of(all, "bellOn")).toHaveLength(state.rings);
        expect(of(all, "handleOn")).toHaveLength(state.rounds);
        expect(of(all, "bellOn", "bellOff")).toHaveLength(rings);
        const swing = Math.abs(of(all, "bell")[0].angle);
        if (state.rings === 0) expect(swing).toBeLessThan(1e-6);
        swung = Math.max(swung, swing);
      },
      view,
    );
    expect(done.good).toBe(true);
    expect(of(seen(done, view), "bellOff", "handleOff")).toHaveLength(0);
    expect(swung).toBeGreaterThan(0.15);
    // More rings than were asked for are all to be seen as well.
    expect(of(seen({ ...done, rings: 4 }), "bellOn")).toHaveLength(4);
    // The pictures lie in the corners of the board, clear of the gears.
    for (const one of of(seen(start), "bellOff", "handleOff")) {
      for (const teeth of GEAR_SIZES.filter((n) => n !== 12)) for (const gear of gearsNow(putGear(start, teeth).state)) expect(Math.hypot(one.x - gear.x, one.y - gear.y)).toBeGreaterThan(cogReach(gear.teeth, GEARS.per).tip + 0.02);
      expect(Math.abs(one.x) + one.size).toBeLessThan(GEAR_BOARD.width / 2);
      expect(one.y - one.size).toBeGreaterThan(0);
      // Big enough to be counted on the smallest phone.
      expect(one.size).toBeGreaterThan(0.17);
    }
  });

  it("sets going what the first round's trains are for, over the last gear, and only when the turning gets there", () => {
    const kinds = { windmill: ["tower", "sails"], cuckoo: ["clockHouse", "bird"], roundabout: ["roundabout", "horses"] } as const;
    const found = new Set<string>();
    for (let seed = 1; seed < 12; seed++) {
      const good = solved(1, seed * 13);
      const [foot, moving] = kinds[good.board.prize!];
      found.add(good.board.prize!);
      const last = gearsNow(good)[good.gears.length - 1];
      for (const state of [good, startGears(1, seed * 13, 0)]) {
        const [stands] = of(seen(state), foot);
        // On top of the frame, always in the same place, where no words lie over it.
        expect(stands.x).toBeCloseTo(PRIZE_X, 5);
        expect(stands.y).toBeGreaterThan(GEAR_BOARD.height + 0.2);
        // The belt goes to it from the last gear, wherever that is.
        const [strap] = of(seen(state), "strap");
        expect([strap.x, strap.y]).toEqual([expect.closeTo(last.x, 5), expect.closeTo(last.y, 5)]);
        const up = strap.angle + Math.PI / 2;
        expect(strap.x + Math.cos(up) * strap.long).toBeCloseTo(PRIZE_X, 2);
        expect(strap.y + Math.sin(up) * strap.long).toBeCloseTo(GEAR_BOARD.height + 0.1, 2);
        const places: string[] = [];
        run(state, (_, all) => places.push(of(all, moving).map((one) => `${one.off.toFixed(3)} ${one.angle.toFixed(3)} ${one.faces.toFixed(3)}`).join()));
        if (state === good) expect(new Set(places).size).toBeGreaterThan(30);
        else expect(new Set(places).size).toBe(1);
      }
    }
    expect(found.size).toBe(3);
  });

  it("stays within what the camera shows of it, whatever is on it", () => {
    const { played, also } = benchSights("gearing", 1);
    const top = Math.max(...also.map((p) => p.y)) - boardSpot(0, 0).y;
    const side = Math.max(...played.map((p) => p.x)) - GEAR_BOARD.x;
    for (let seed = 1; seed < 30; seed++) {
      for (const one of seen(solved(1, seed * 3))) {
        expect(one.y).toBeLessThan(top);
        expect(Math.abs(one.x)).toBeLessThan(side);
      }
    }
  });
});

describe("the light that helps on Gordon's board", () => {
  it("is there only once the next step is lit, on the peg or the handle that the words mean", () => {
    for (const round of [1, 2, 3]) {
      const start = startGears(round, 21, 0);
      expect(trainGlow(start)).toBeNull();
      const lit = { ...start, lit: true };
      const glow = trainGlow(lit)!;
      const where = gearsNow(start);
      const on = round === 2 ? where[where.length - 1] : start.board.pegs[start.board.open[0]];
      expect([glow.x, glow.y]).toEqual([expect.closeTo(on.x, 1), expect.closeTo(on.y, 1)]);
      const ready = round === 2 ? { ...lit, guess: (start.board.teeth.length % 2 === 1 ? start.board.way : -start.board.way) as 1 | -1 } : { ...lit, gears: start.board.right };
      const go = trainGlow(ready)!;
      expect([go.x, go.y]).toEqual([where[0].x, where[0].y]);
      // The gear itself hides the middle of the light: enough of it has to show all round.
      expect(go.size).toBeGreaterThan(cogReach(ready.gears[0], GEARS.per).tip * 4);
      expect(trainGlow({ ...ready, phase: "run" })).toBeNull();
    }
    // On the peg that wants a gear, and not on the one the child has picked out.
    const board = dealGears(1, 5, 2);
    const other = trainGlow({ ...startGears(1, 5, 0), lit: true, board, gears: board.teeth, pick: board.open[2] })!;
    expect([other.x, other.y]).toEqual([expect.closeTo(board.pegs[board.open[0]].x, 5), expect.closeTo(board.pegs[board.open[0]].y, 5)]);
  });
});

describe("the board when nobody plays at it", () => {
  it("shows a train that runs, with its windmill going round slowly, and stands still where that is wanted", () => {
    const [now, later] = [seen(null, newTrainView(), 0, 10), seen(null, newTrainView(), 0, 11)];
    expect(cogs(now).length).toBeGreaterThanOrEqual(4);
    cogs(now).forEach((one, i) => {
      const turned = same(one.angle, cogs(later)[i].angle);
      expect(turned).toBeGreaterThan(0.05);
      expect(turned).toBeLessThan(1.6);
    });
    expect(of(now, "sails")).toHaveLength(1);
    expect(of(now, "sails")[0].angle).not.toBeCloseTo(of(later, "sails")[0].angle, 2);
    expect(of(now, "peg", "question", "clockwise", "bell", "ring0")).toHaveLength(0);
    const [a, b] = [seen(null, newTrainView(), 0, 10, true), seen(null, newTrainView(), 0, 11, true)];
    expect(a).toEqual(b);
  });

  it("is played through by the help alone with something to look at in every frame", () => {
    for (const round of [1, 2, 3]) {
      const { game } = playCity(startCity("gearing", round, 5, 0), 90, byKeys);
      expect(game.state.phase).toBe("done");
      expect(cogs(seen(game.state as GearState)).length).toBeGreaterThan(1);
    }
  });
});
