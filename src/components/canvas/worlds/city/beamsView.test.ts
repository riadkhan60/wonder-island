import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { BEAMS, beamsHint, beamsNow, pickMirror, startBeams, tickBeams, type BeamRay, type BeamState } from "@/game/logic/beamCourt";
import { startCity } from "@/game/logic/cityGames";
import { BEAM_COURT, COURT_REST } from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { byKeys, playCity } from "@/test/cityGames";
import { newShot } from "../peaks/shots";
import { BEAM_HIGH, BLOOM, LENS, PETALS } from "./beamPieces";
import { BEAM_PIECES, beamsGlow, drawBeams, newBeamsView, type BeamPiece, type BeamsView } from "./beamsView";
import { LIGHT_PIECES, type LightPiece } from "./lights";
import { benchShot, COURT_FLOOR, courtSpot } from "./play";
import { LIFT } from "./roads";

interface Drawn<Piece extends string> {
  piece: Piece;
  at: THREE.Vector3;
  matrix: THREE.Matrix4;
  tint: THREE.Color;
}

/** What there is to be seen of the court at a moment: its things, and its light. */
function seen(state: BeamState | null, view: BeamsView = newBeamsView(), dt = 0, time = 0, still = false) {
  const things: Drawn<BeamPiece>[] = [];
  const lights: Drawn<LightPiece>[] = [];
  const into = <Piece extends string>(list: Drawn<Piece>[]) => (piece: Piece, matrix: THREE.Matrix4, tint = new THREE.Color(1, 1, 1)) => {
    list.push({ piece, matrix: matrix.clone(), at: new THREE.Vector3().setFromMatrixPosition(matrix), tint: tint.clone() });
  };
  drawBeams(into(things), into(lights), state, view, dt, time, still);
  return { things, lights };
}
const of = <Piece extends string>(all: readonly Drawn<Piece>[], ...pieces: Piece[]) => all.filter((one) => pieces.includes(one.piece));
const bright = (colour: THREE.Color) => Math.max(colour.r, colour.g, colour.b);
/** The way something of a model looks once it is there. */
const looks = (one: Drawn<string>, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).transformDirection(one.matrix);
const DT = 1 / 60;

/** Courts of every round and turn, as they are dealt and with their mirrors as they should stand. */
function* courts(seeds: number): Generator<BeamState> {
  for (const round of [1, 2, 3]) {
    for (let seed = 1; seed <= seeds; seed++) {
      let game = startCity("beaming", round, seed * 331, 0);
      for (let turn = 0; turn < BEAMS.turns; turn++) {
        const state = game.state as BeamState;
        yield state;
        const angles = state.board.start.map((a, i) => state.board.plan.find((step) => step.mirror === i)?.angle ?? a);
        yield { ...state, angles };
        if (seed > 3) break;
        game = playCity(game, 60, (now) => (now.id === "beaming" && now.state.turn > turn ? {} : byKeys(now)), {}, 0.1).game;
        if ((game.state as BeamState).turn <= turn) break;
      }
    }
  }
}

/** How strong the light of a beam is at a place, at the height it goes at. */
function lightAt(lights: readonly Drawn<LightPiece>[], x: number, z: number): number {
  let strong = 0;
  for (const one of of(lights, "beam", "fade")) {
    if (Math.abs(one.at.y - COURT_FLOOR - BEAM_HIGH) > 0.05) continue;
    const spot = courtSpot(x, z, BEAM_HIGH);
    const local = new THREE.Vector3(spot.x, one.at.y, spot.z).applyMatrix4(one.matrix.clone().invert());
    if (local.x < -1e-6 || local.x > 1 + 1e-6 || Math.abs(local.y) > 0.3) continue;
    strong += bright(one.tint) * (one.piece === "fade" ? 1 - local.x : 1);
  }
  return strong;
}

describe("the light's court as it is drawn", () => {
  it("never needs more pieces than there are", () => {
    for (const state of courts(40)) {
      const { things, lights } = seen(state);
      for (const [piece, { most }] of Object.entries(BEAM_PIECES)) expect(of(things, piece as BeamPiece).length, piece).toBeLessThanOrEqual(most);
      for (const [piece, { most }] of Object.entries(LIGHT_PIECES)) expect(of(lights, piece as LightPiece).length, piece).toBeLessThanOrEqual(most);
    }
  });

  it("has every mirror, hedge and flower where the rules have it, and each mirror looking the way it stands", () => {
    for (const state of courts(12)) {
      const { board, angles } = state;
      const { things, lights } = seen(state);
      const tables = of(things, "turntable");
      expect(tables).toHaveLength(board.mirrors.length);
      expect(of(things, "splitter")).toHaveLength(board.mirrors.filter((m) => m.glass).length);
      expect(of(lights, "pane")).toHaveLength(board.mirrors.filter((m) => m.glass).length);
      const frames = of(things, "mirror", "splitter");
      expect(frames).toHaveLength(board.mirrors.length);
      board.mirrors.forEach(({ x, z, glass }, i) => {
        const spot = courtSpot(x, z);
        const frame = frames.find((one) => Math.hypot(one.at.x - spot.x, one.at.z - spot.z) < 1e-4)!;
        expect(frame.piece).toBe(glass ? "splitter" : "mirror");
        for (const one of [frame, tables.find((table) => Math.hypot(table.at.x - spot.x, table.at.z - spot.z) < 1e-4)!, ...(glass ? of(lights, "pane") : [])]) {
          const face = looks(one, 0, 0, 1);
          expect(Math.abs(face.x * Math.cos(angles[i]) + face.z * Math.sin(angles[i]))).toBeCloseTo(1, 5);
        }
      });
      const hedges = of(things, "hedge");
      expect(hedges).toHaveLength(board.hedges.length);
      board.hedges.forEach(({ x, z, radius }, i) => {
        const spot = courtSpot(x, z);
        expect(Math.hypot(hedges[i].at.x - spot.x, hedges[i].at.z - spot.z)).toBeLessThan(1e-4);
        const size = new THREE.Vector3().setFromMatrixScale(hedges[i].matrix);
        expect([size.x, size.z]).toEqual([expect.closeTo(radius, 5), expect.closeTo(radius, 5)]);
        // As high as any other: a wide one is no tower.
        expect(size.y).toBeCloseTo(1, 5);
      });
      const tubs = of(things, "tub");
      expect(tubs).toHaveLength(board.flowers.length);
      board.flowers.forEach(({ x, z }, i) => expect(Math.hypot(tubs[i].at.x - courtSpot(x, z).x, tubs[i].at.z - courtSpot(x, z).z)).toBeLessThan(1e-4));
      const [lantern] = of(things, "lantern");
      const ahead = looks(lantern, 0, 0, 1);
      expect([ahead.x, ahead.z]).toEqual([expect.closeTo(Math.cos(board.lantern.angle), 5), expect.closeTo(Math.sin(board.lantern.angle), 5)]);
      for (const one of [...tables, ...tubs, ...hedges, lantern]) expect(one.at.y).toBeCloseTo(COURT_FLOOR, 5);
    }
  });

  it("has light all along every way the rules send it, from the lantern's lens on, and nowhere else", () => {
    for (const state of courts(12)) {
      const { lights } = seen(state);
      const rays = beamsNow(state);
      const beside = (ray: BeamRay, x: number, z: number) => {
        const [dx, dz] = [Math.cos(ray.angle), Math.sin(ray.angle)];
        const along = Math.max(0, Math.min(Math.hypot(ray.x1 - ray.x0, ray.z1 - ray.z0), (x - ray.x0) * dx + (z - ray.z0) * dz));
        return Math.hypot(ray.x0 + dx * along - x, ray.z0 + dz * along - z);
      };
      rays.forEach((ray, i) => {
        const far = Math.hypot(ray.x1 - ray.x0, ray.z1 - ray.z0);
        const lens = i === 0 ? LENS : 0;
        for (let at = lens + 0.05; at < far - 0.05; at += 0.23) {
          const strong = lightAt(lights, ray.x0 + Math.cos(ray.angle) * at, ray.z0 + Math.sin(ray.angle) * at);
          // At the edge of the court it fades away, and is still plain to see there.
          expect(strong).toBeGreaterThan(ray.half ? 0.12 : 0.24);
          if (far - at > 1.7 || ray.ends.kind !== "edge") expect(strong).toBeGreaterThan(ray.half ? 0.4 : 0.8);
        }
        if (i === 0) expect(lightAt(lights, ray.x0, ray.z0)).toBe(0);
      });
      for (let x = -9.5; x <= 9.5; x += 1.9) for (let z = -7; z <= 7; z += 1.4) if (rays.every((ray) => beside(ray, x, z) > 1.1)) expect(lightAt(lights, x, z)).toBe(0);
    }
  });

  it("turns every band of light to whoever looks from the south, from high up in the game or from behind Milo, so that it is never a mere line", () => {
    for (const state of courts(6)) {
      const { lights } = seen(state);
      for (const one of of(lights, "beam", "fade")) {
        if (Math.abs(one.at.y - COURT_FLOOR - BEAM_HIGH) > 0.05) continue;
        const [along, across, face] = [looks(one, 1, 0, 0), looks(one, 0, 1, 0), looks(one, 0, 0, 1)];
        expect(Math.abs(along.y)).toBeLessThan(1e-5);
        expect(Math.abs(across.dot(along))).toBeLessThan(1e-5);
        for (const pitch of [0.4, 1.08]) {
          // How much of its width is seen, however it runs.
          const eye = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
          const best = eye.clone().addScaledVector(along, -eye.dot(along)).normalize();
          expect(Math.abs(face.dot(best))).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it("draws a half of the light fainter and narrower than the whole of it, and all of it warm", () => {
    let halves = 0;
    for (const state of courts(8)) {
      const { lights } = seen(state);
      const high = of(lights, "beam").filter((one) => Math.abs(one.at.y - COURT_FLOOR - BEAM_HIGH) < 0.05);
      const wide = (one: Drawn<string>) => new THREE.Vector3().setFromMatrixScale(one.matrix).y;
      for (const ray of beamsNow(state)) {
        const [dx, dz] = [Math.cos(ray.angle), Math.sin(ray.angle)];
        const mine = high.filter((one) => looks(one, 1, 0, 0).dot(new THREE.Vector3(dx, 0, dz)) > 0.99999 && Math.abs((one.at.x - BEAM_COURT.x - ray.x0) * dz - (one.at.z - BEAM_COURT.z - ray.z0) * dx) < 1e-3 && Math.hypot(one.at.x - BEAM_COURT.x - ray.x0, one.at.z - BEAM_COURT.z - ray.z0) < 0.6);
        for (const one of mine) {
          expect(one.tint.r).toBeGreaterThan(one.tint.b * 2);
          if (ray.half) halves++;
          expect(wide(one) < 0.2).toBe(ray.half);
          expect(bright(one.tint) < 0.7).toBe(ray.half);
        }
      }
    }
    expect(halves).toBeGreaterThan(10);
  });

  it("marks the mirror that is picked out by a ring and an arrow to either side, and only while there is something to do", () => {
    const start = startBeams(2, 77, 0);
    for (let mirror = 0; mirror < start.board.mirrors.length; mirror++) {
      const state = pickMirror({ ...start, pick: (mirror + 1) % start.board.mirrors.length }, mirror).state;
      const { things } = seen(state);
      const spot = courtSpot(state.board.mirrors[mirror].x, state.board.mirrors[mirror].z);
      for (const piece of ["pickRing", "turnLeft", "turnRight"] as const) {
        const [one, ...more] = of(things, piece);
        expect(more).toHaveLength(0);
        expect(Math.hypot(one.at.x - spot.x, one.at.z - spot.z)).toBeLessThan(1e-4);
        // It does not turn with the mirror: right stays right.
        expect(looks(one, 1, 0, 0).x).toBeCloseTo(1, 5);
      }
    }
    for (const phase of ["rest", "finish", "done"] as const) expect(of(seen({ ...start, phase }).things, "pickRing", "turnLeft", "turnRight")).toHaveLength(0);
    expect(of(seen(null).things, "pickRing", "turnLeft", "turnRight")).toHaveLength(0);
  });

  it("shows the arrow of the way that it is turned in golden, and with the help lit only the one that is right", () => {
    const start = startBeams(2, 77, 0);
    const golden = (one: Drawn<string>) => one.tint.b / one.tint.r < 0.3;
    for (const way of [1, -1] as const) {
      const { things } = seen({ ...start, way });
      expect(golden(of(things, way === 1 ? "turnRight" : "turnLeft")[0])).toBe(true);
      expect(golden(of(things, way === 1 ? "turnLeft" : "turnRight")[0])).toBe(false);
    }
    expect(of(seen(start).things, "turnLeft", "turnRight").some(golden)).toBe(false);
    let turns = 0;
    for (const state of courts(20)) {
      if (state.phase !== "play") continue;
      const lit = { ...state, lit: true };
      const hint = beamsHint(lit);
      const { things } = seen(lit);
      const arrows = of(things, "turnLeft", "turnRight");
      const glow = beamsGlow(lit);
      expect(beamsGlow({ ...state, lit: false })).toBeNull();
      if (hint.kind === "wait") {
        expect(glow).toBeNull();
        continue;
      }
      const { x, z } = state.board.mirrors[hint.kind === "pick" ? hint.mirror : state.pick];
      expect([glow!.x, glow!.z]).toEqual([x, z]);
      expect(glow!.size).toBeGreaterThan(3.4);
      if (hint.kind !== "turn") continue;
      turns++;
      expect(arrows.map((one) => one.piece)).toEqual([hint.way === 1 ? "turnRight" : "turnLeft"]);
      expect(golden(arrows[0])).toBe(true);
    }
    expect(turns).toBeGreaterThan(20);
    expect(beamsGlow({ ...start, lit: true, phase: "rest" })).toBeNull();
  });

  it("lays what is flat far enough over the painted floor to be seen from the camera of every screen", () => {
    // As in the robots' yard: the floor's paint is drawn as if it lay a hair nearer than it does (`roadMaterial`).
    const floor = terrainHeight(BEAM_COURT.x, BEAM_COURT.z) + LIFT.stone;
    let need = 0;
    for (const [width, height] of [[640, 360], [360, 640], [844, 390], [1280, 720]]) {
      const shot = benchShot("beaming", 1, width, height, newShot());
      const ahead = new THREE.Vector3(shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z).normalize();
      const up = new THREE.Vector3(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
      const dot = (2 * Math.tan(THREE.MathUtils.degToRad(viewAngle(width / height)) / 2)) / height;
      const edge = courtSpot(0, -BEAM_COURT.halfZ);
      const away = new THREE.Vector3(0, edge.y - shot.y, edge.z - shot.z);
      const [deep, high] = [away.dot(ahead), away.dot(up)];
      need = Math.max(need, ((shot.y - floor) * up.y * dot) / -(ahead.y + (up.y * high) / deep));
    }
    expect(need).toBeGreaterThan(0.01);
    const flat = of(seen(startBeams(2, 77, 0)).things, "pickRing", "turnLeft", "turnRight");
    expect(flat).toHaveLength(3);
    for (const one of flat) expect(one.at.y - floor, one.piece).toBeGreaterThan(need * 1.05);
  });

  it("brings the things of a new court up in half a second, and shows the first one it sees at once", () => {
    const view = newBeamsView();
    const [a, b] = [startBeams(2, 77, 0), startBeams(2, 78, 0)];
    const size = (all: { things: Drawn<BeamPiece>[] }) => new THREE.Vector3().setFromMatrixScale(of(all.things, "mirror")[0].matrix).x;
    expect(size(seen(a, view, DT))).toBeCloseTo(1, 5);
    const sizes = Array.from({ length: 40 }, () => size(seen(b, view, DT)));
    expect(sizes[0]).toBeLessThan(0.4);
    expect(Math.max(...sizes)).toBeLessThan(1.12);
    expect(sizes[32]).toBeCloseTo(1, 5);
    // For whoever wants less motion they are simply there.
    expect(size(seen(a, view, DT, 0, true))).toBeCloseTo(1, 5);
  });
});

describe("the flowers in the court", () => {
  /** How far the petals of each flower lean out, 0 in the bud and 1 wide open, and how far its head hangs: 0 is upright, and more than a quarter turn is down. */
  function heads({ things }: { things: Drawn<BeamPiece>[] }) {
    const petals = of(things, "petal");
    return Array.from({ length: petals.length / PETALS }, (_, i) => {
      const mine = petals.slice(i * PETALS, (i + 1) * PETALS);
      const axis = mine.reduce((sum, one) => sum.add(looks(one, 0, 1, 0)), new THREE.Vector3()).normalize();
      const lean = mine.reduce((sum, one) => sum + looks(one, 0, 1, 0).angleTo(axis) / PETALS, 0);
      return { open: (lean + BLOOM.shut) / (BLOOM.wide + BLOOM.shut), hangs: Math.acos(axis.y), to: axis };
    });
  }

  it("sleep as buds that hang their heads, open part of the way while the light warms them, and look up at the child wide awake", () => {
    let game = startCity("beaming", 1, 5, 0);
    const view = newBeamsView();
    let warmed = 0;
    let awake = 0;
    const each = (state: BeamState) => {
      const all = seen(state, view, DT, state.time);
      heads(all).forEach((head, i) => {
        if (state.awake[i]) return;
        // Not yet awake: never wide open.
        expect(head.open).toBeLessThan(0.72);
        if (state.glow[i] > 0.7) warmed = Math.max(warmed, head.open);
      });
    };
    each(game.state as BeamState);
    const [asleep] = heads(seen(game.state as BeamState));
    expect(asleep.open).toBeLessThan(0.15);
    expect(asleep.hangs).toBeGreaterThan(1.4);
    let last = (game.state as BeamState).time;
    game = playCity(game, 40, (now) => {
      const state = now.state as BeamState;
      last = state.time;
      return state.awake.every(Boolean) ? {} : byKeys(now);
    }, {}, 0.1).game;
    expect(last).toBeGreaterThan(0);
    // The same, frame by frame, through the light coming and the waking.
    let state = startBeams(1, 5, 0);
    const [{ angle, mirror }] = state.board.plan;
    state = { ...state, angles: state.angles.map((a, i) => (i === mirror ? angle : a)), asked: true };
    for (let t = DT; t < 4; t += DT) {
      state = tickBeams(state, t, 0).state;
      if (state.turn > 0) break;
      each(state);
      if (state.awake[0]) awake = Math.max(awake, heads(seen(state, view, DT, t))[0].open);
    }
    expect(warmed).toBeGreaterThan(0.3);
    expect(awake).toBeGreaterThan(0.9);
    const wide = heads(seen({ ...state, awake: [true], glow: [1] }))[0];
    expect(wide.open).toBeCloseTo(1, 1);
    expect(wide.hangs).toBeLessThan(0.7);
    // Its face is turned to the south, where the child looks from.
    expect(wide.to.z).toBeGreaterThan(0.25);
  });

  it("have a face that sleeps until they are awake, and petals of their own colours, those of two sisters alike", () => {
    const one = startBeams(1, 5, 0);
    const three = [...courts(3)].filter((state) => state.round === 1 && state.board.flowers.length === 3)[0];
    expect(of(seen(one).things, "heartAwake")).toHaveLength(0);
    expect(of(seen(one).things, "heartAsleep")).toHaveLength(1);
    const { things } = seen({ ...three, awake: [true, false, true] });
    expect(of(things, "heartAwake")).toHaveLength(2);
    expect(of(things, "heartAsleep")).toHaveLength(1);
    const colours = (state: BeamState) => {
      const petals = of(seen(state).things, "petal");
      return new Set(petals.map((petal) => petal.tint.getHexString()));
    };
    expect(colours(three).size).toBe(3);
    // The next one to be woken has another, and so have the next two sisters.
    for (const round of [2, 3]) {
      const [first, second] = [0, 1].map((turn) => colours({ ...startBeams(round, 9, 0), turn }));
      expect([first.size, second.size]).toEqual([1, 1]);
      expect([...first]).not.toEqual([...second]);
    }
  });

  it("do not stir by themselves for whoever wants less motion", () => {
    const state = startBeams(3, 9, 0);
    for (const now of [state, { ...state, awake: [true, true], glow: [1, 1], phase: "finish" as const }, null]) {
      const [a, b] = [seen(now, newBeamsView(), 0, 1, true), seen(now, newBeamsView(), 0, 2.3, true)];
      expect(a.things.map((one) => one.matrix.elements)).toEqual(b.things.map((one) => one.matrix.elements));
      expect(a.lights.map((one) => [...one.matrix.elements, one.tint.r])).toEqual(b.lights.map((one) => [...one.matrix.elements, one.tint.r]));
    }
  });
});

describe("the court while nobody plays", () => {
  it("stands as the city has it, with its light on two flowers that are awake", () => {
    const { things, lights } = seen(null);
    const at = (p: { x: number; z: number }) => courtSpot(p.x, p.z);
    for (const [piece, places] of [["turntable", COURT_REST.mirrors], ["tub", COURT_REST.flowers], ["hedge", COURT_REST.hedges], ["lantern", [COURT_REST.lantern]]] as const) {
      const all = of(things, piece);
      expect(all).toHaveLength(places.length);
      for (const place of places) expect(all.some((one) => Math.hypot(one.at.x - at(place).x, one.at.z - at(place).z) < 1e-4)).toBe(true);
    }
    expect(of(things, "heartAwake")).toHaveLength(2);
    for (const flower of COURT_REST.flowers) expect(lightAt(lights, flower.x - BEAMS.flower - 0.2, flower.z)).toBeGreaterThan(0.4);
    expect(beamsNow(startBeams(1, 1, 0)).length).toBeGreaterThan(0);
  });
});
