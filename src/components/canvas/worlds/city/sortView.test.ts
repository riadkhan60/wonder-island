import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { startCity } from "@/game/logic/cityGames";
import { chooseCard, fits, SORTING, sortHint, startSorting, thingsNow, type SortState } from "@/game/logic/sortMachine";
import { SORT_BELT } from "@/game/world/city/sites";
import { byKeys, playCity } from "@/test/cityGames";
import { LIGHT_PIECES, type LightPiece } from "./lights";
import { SORT_PAINT } from "./palette";
import { BOX_PLACES, SORTER, sorterSpot, thingSpot, TOY_SIZE } from "./play";
import { drawSorting, newSortView, SORT_PIECES, sortGlow, type SortPiece, type SortView } from "./sortView";

interface Drawn<Piece extends string> {
  piece: Piece;
  at: THREE.Vector3;
  matrix: THREE.Matrix4;
  tint: THREE.Color;
}

/** What there is to be seen of the machine at a moment. */
function seen(state: SortState | null, view: SortView = newSortView(), dt = 0, time = 0, still = false) {
  const things: Drawn<SortPiece>[] = [];
  const lights: Drawn<LightPiece>[] = [];
  const into = <Piece extends string>(list: Drawn<Piece>[]) => (piece: Piece, matrix: THREE.Matrix4, tint = new THREE.Color(1, 1, 1)) => {
    list.push({ piece, matrix: matrix.clone(), at: new THREE.Vector3().setFromMatrixPosition(matrix), tint: tint.clone() });
  };
  drawSorting(into(things), into(lights), state, view, dt, time, still);
  return { things, lights };
}
type Seen = ReturnType<typeof seen>;
const named = (all: Seen, start: string) => all.things.filter((one) => one.piece.startsWith(start));
const wide = (one: Drawn<string>) => new THREE.Vector3().setFromMatrixScale(one.matrix).x;
/** Where something is at the bench: how far out from its gate, how high, and how far back. */
const placed = ({ at }: { at: THREE.Vector3 }) => {
  const foot = sorterSpot(0, 0, 0);
  return { out: at.x - foot.x, up: at.y - foot.y, back: foot.z - at.z };
};
const DT = 1 / 60;

/** Moments out of whole rounds, played well, and some of them with a wrong box or a wrong card. */
function* moments(): Generator<SortState> {
  for (const round of [1, 2, 3]) {
    for (const seed of [3, 41]) {
      const states: SortState[] = [];
      let last = -1;
      playCity(startCity("sifting", round, seed * 97, 0), 90, (now) => {
        const state = now.state as SortState;
        states.push(state);
        const wrong = state.phase === "play" && state.at !== last && state.at % 3 === 1;
        if (state.phase === "play") last = state.at;
        if (!wrong) return byKeys(now);
        if (round < 3) return { press: fits(state.board.rule, state.board.things[state.at]) ? "right" : "left" };
        return state.at >= SORTING.watch ? { number: state.board.cards.findIndex((_, i) => i !== state.board.right && !state.out[i]) } : byKeys(now);
      }, {}, 0.1);
      for (let i = 0; i < states.length; i += 3) yield states[i];
    }
  }
}

/** The toys of the machine as they are to be seen: each body with its coat and its bow. */
function toys(all: Seen) {
  return named(all, "toy:").map((body) => {
    const [shape, size] = [body.piece.slice(4), wide(body)];
    // On top of it, or before it under its tip.
    const worn = ({ at }: Drawn<string>) => Math.abs(at.x - body.at.x) < 1e-6 && Math.abs(at.z - body.at.z) < size / 2 && at.y > body.at.y && at.y < body.at.y + size * 1.25;
    return {
      shape,
      body,
      coat: named(all, "coat:").find((one) => one.at.distanceTo(body.at) < 1e-6)?.piece ?? null,
      bows: named(all, "toyBow").filter(worn).length,
    };
  });
}

describe("Pascal's machine as it is drawn", () => {
  const all = [...moments()];

  it("is looked at in many moments of every round", () => {
    expect(all.length).toBeGreaterThan(300);
    const kinds = new Set(all.flatMap((state) => thingsNow(state).map((thing) => `${thing.on} ${thing.yes}`)));
    expect([...kinds].sort()).toEqual(["belt false", "tray false", "tray true", "way false", "way true"]);
    expect(all.some((state) => state.sent && !state.sent.well)).toBe(true);
    expect(all.some((state) => state.card !== null)).toBe(true);
  });

  it("never needs more pieces than there are", () => {
    // One view for a whole game, so that the things of two turns are there at once now and then.
    const view = newSortView();
    for (const state of all) {
      const { things, lights } = seen(state, view, 0.1);
      for (const [piece, { most }] of Object.entries(SORT_PIECES)) expect(things.filter((one) => one.piece === piece).length, piece).toBeLessThanOrEqual(most);
      for (const [piece, { most }] of Object.entries(LIGHT_PIECES)) expect(lights.filter((one) => one.piece === piece).length, piece).toBeLessThanOrEqual(most);
    }
  });

  it("has every thing where the rules have it, with its own shape, coat, bow and colour, and as big as it is", () => {
    for (const state of all) {
      const { things, rule } = state.board;
      const drawn = toys(seen(state));
      const wanted = thingsNow(state).map((where, i) => ({ thing: things[i], where, place: things.slice(0, i).filter((one) => fits(rule, one) === where.yes).length }));
      // What is still further along than the belt is long is not there yet.
      const there = wanted.filter(({ where }) => where.on !== "belt" || where.at * SORTER.belt.apart < SORT_BELT.from - SORT_BELT.gate + 0.3);
      expect(drawn).toHaveLength(there.length);
      for (const { thing, where, place } of there) {
        const spot = thingSpot(where, place);
        const mine = drawn.find(({ body }) => Math.hypot(body.at.x - spot.x, body.at.z - spot.z) < 1e-6 && Math.abs(body.at.y - spot.y) < 0.02);
        expect(mine, `${where.on} ${where.at}`).toBeDefined();
        expect(mine!.shape).toBe(thing.shape);
        expect(mine!.coat).toBe(thing.coat === "plain" ? null : `coat:${thing.shape}:${thing.coat}`);
        expect(mine!.bows).toBe(thing.bow ? 1 : 0);
        expect(mine!.body.tint.getHexString()).toBe(new THREE.Color(SORT_PAINT.toys[thing.colour]).getHexString());
        expect(wide(mine!.body)).toBeCloseTo(TOY_SIZE[thing.size], 5);
      }
    }
  });

  it("never has one thing inside another", () => {
    for (const state of all) {
      const rows = thingsNow(state).map((where, i) => ({ where, half: TOY_SIZE[state.board.things[i].size] / 2 }));
      const spots = rows.filter(({ where }) => where.on !== "way").map(({ where, half }) => ({ ...thingSpot(where, 0), half }));
      spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z))).toBeGreaterThan(a.half + b.half)));
      expect(Math.max(...[true, false].map((yes) => rows.filter(({ where }) => where.on === "tray" && where.yes === yes).length))).toBeLessThanOrEqual(BOX_PLACES);
    }
  });

  it("has its rule on the sign, as pictures side by side, with what must not be crossed out", () => {
    const { sign } = SORTER;
    let [two, crossed] = [0, 0];
    for (const state of all) {
      const pictures = named(seen(state), "sign");
      for (const one of pictures) {
        const { out, up, back } = placed(one);
        expect(Math.abs(out + sign.out) + wide(one) / 2).toBeLessThan(sign.half);
        expect(Math.abs(up - sign.up) + wide(one) / 2).toBeLessThan(sign.high);
        expect(back).toBeLessThan(sign.back);
        expect(back).toBeGreaterThan(sign.back - 0.06);
      }
      if (state.round === 3) continue;
      const { rule } = state.board;
      const features = pictures.filter((one) => one.piece.startsWith("sign:"));
      expect(features.map((one) => one.piece).sort()).toEqual(rule.map((part) => `sign:${part.is}`).sort());
      expect(pictures.filter((one) => one.piece === "signPlus")).toHaveLength(rule.length - 1);
      const nots = pictures.filter((one) => one.piece === "signNot");
      expect(nots).toHaveLength(rule.filter((part) => part.not).length);
      expect(pictures.filter((one) => one.piece === "signAsk")).toHaveLength(0);
      if (rule.length === 2) {
        two++;
        expect(Math.abs(features[0].at.x - features[1].at.x)).toBeGreaterThan((wide(features[0]) + wide(features[1])) / 2);
      } else expect(wide(features[0])).toBeGreaterThan(0.85);
      for (const not of nots) {
        crossed++;
        const under = features.find((one) => one.piece === `sign:${rule.find((part) => part.not)!.is}`)!;
        expect(not.at.x).toBeCloseTo(under.at.x, 5);
        expect(not.at.y).toBeCloseTo(under.at.y, 5);
        // Before it, and as big.
        expect(not.at.z).toBeGreaterThan(under.at.z + 0.01);
        expect(wide(not)).toBeGreaterThanOrEqual(wide(under));
      }
    }
    expect(two).toBeGreaterThan(20);
    expect(crossed).toBeGreaterThan(5);
  });

  it("keeps the secret rule to itself in the third round, but for the card it is looking at, and shows it once it is found", () => {
    let [asked, looked, found] = [0, 0, 0];
    for (const state of all) {
      if (state.round !== 3) continue;
      const pictures = named(seen(state), "sign").map((one) => one.piece);
      const shown = pictures.filter((piece) => piece.startsWith("sign:")).sort();
      const over = state.phase === "rest" || state.phase === "finish" || state.phase === "done";
      const card = state.card !== null ? state.board.cards[state.card] : null;
      if (card === null) {
        asked++;
        expect(pictures).toEqual(["signAsk"]);
        continue;
      }
      expect(shown).toEqual(card.map((part) => `sign:${part.is}`).sort());
      if (over) {
        found++;
        expect(card).toBe(state.board.rule);
      } else looked++;
    }
    expect(asked).toBeGreaterThan(30);
    expect(looked).toBeGreaterThan(4);
    expect(found).toBeGreaterThan(4);
  });

  it("moves the bars of the belt along with what stands on it, and has them only where the belt is", () => {
    const start = startSorting(1, 5, 0);
    const bars = (state: SortState, view?: SortView) => named(seen(state, view), "slat").map((one) => placed(one).out).sort((a, b) => a - b);
    const still = bars(start);
    expect(still.length).toBeGreaterThan(8);
    for (const out of still) {
      expect(out).toBeGreaterThan(0.3);
      expect(out).toBeLessThan(SORT_BELT.from - SORT_BELT.gate + 0.5);
    }
    const gaps = still.slice(1).map((out, i) => out - still[i]);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 5);
    // A thing sent on well draws the belt on by a place in all, and the bars go with the things.
    const right = fits(start.board.rule, start.board.things[0]);
    const going = (part: number): SortState => ({ ...start, phase: "run", sent: { yes: right, well: true }, played: 1, until: 1 + SORTING.send * (1 - part) });
    for (const part of [0.2, 0.5, 0.8]) {
      const state = going(part);
      const moved = (1 - thingsNow(state)[1].at) * SORTER.belt.apart;
      const now = bars(state);
      const to = still.map((out) => out - moved);
      expect(to.filter((out) => out > 0.45 && out < 4.5).every((out) => now.some((one) => Math.abs(one - out) < 1e-5)), `${part}`).toBe(true);
    }
    // Once it has gone all the way they are just as they were.
    expect(bars({ ...start, at: 1 }).map((out) => out.toFixed(5))).toEqual(still.map((out) => out.toFixed(5)));
  });

  it("has the things of a new turn come along from the east in a moment while the old ones go, and the first it sees there at once", () => {
    const view = newSortView();
    // The old ones are all in their boxes, so whatever is on the belt is new.
    const [a, b] = [{ ...startSorting(1, 77, 0), at: 6 }, startSorting(1, 78, 0)];
    const first = named(seen(a, view, DT), "toy:");
    expect(first).toHaveLength(a.board.things.length);
    for (const one of first) expect([TOY_SIZE.big, TOY_SIZE.small].some((size) => Math.abs(wide(one) - size) < 1e-5)).toBe(true);
    const outs: number[] = [];
    let old = 0;
    for (let t = 0; t < 1.4; t += DT) {
      const now = named(seen(b, view, DT, t), "toy:");
      const mine = now.filter((one) => Math.abs(placed(one).back) < 1e-5);
      for (const one of mine) expect([TOY_SIZE.big, TOY_SIZE.small].some((size) => Math.abs(wide(one) - size) < 1e-5)).toBe(true);
      if (now.length > mine.length) old++;
      outs.push(Math.min(...mine.map((one) => placed(one).out)));
    }
    expect(outs[0]).toBeGreaterThan(1);
    expect(outs.every((out, i) => i === 0 || out <= outs[i - 1] + 1e-6)).toBe(true);
    expect(outs[outs.length - 1]).toBeCloseTo(0, 5);
    // The old ones have shrunk away within half a second.
    expect(old).toBeGreaterThan(8);
    expect(old).toBeLessThan(32);
    // One that is sent off before it has come all the way goes from the gate like any other.
    const [again, hurried] = [newSortView(), { ...b, phase: "run" as const, sent: { yes: true, well: true }, played: 1, until: 1.6 }];
    seen(a, again, DT);
    seen(b, again, DT);
    expect(Math.min(...named(seen(hurried, again, DT), "toy:").map((one) => Math.abs(placed(one).out)))).toBeLessThan(0.3);
    // For whoever wants less motion they are simply there, and the old ones are not.
    const calm = newSortView();
    seen(a, calm, DT, 0, true);
    const there = named(seen(b, calm, DT, 0, true), "toy:");
    expect(there.length).toBeLessThanOrEqual(b.board.things.length);
    expect(Math.min(...there.map((one) => placed(one).out))).toBeCloseTo(0, 5);
  });

  it("looks with its eyes at what it is about: the thing at the gate, the one on its way, the card on the sign", () => {
    const { face } = SORTER;
    const look = (state: SortState | null) => {
      const pupils = named(seen(state), "pupil").map(placed).sort((a, b) => a.out - b.out);
      expect(pupils).toHaveLength(2);
      const [x, y] = [(pupils[0].out + pupils[1].out) / 2, (pupils[0].up + pupils[1].up) / 2 - face.up - 0.04];
      // Both the same way, and never out of the eye.
      expect(pupils[1].out - pupils[0].out).toBeCloseTo(face.apart * 2, 5);
      expect(Math.hypot(x, y)).toBeLessThan(0.066);
      return [x, y];
    };
    const start = startSorting(1, 5, 0);
    const on = (yes: boolean, at: number): SortState => ({ ...start, phase: "run", sent: { yes, well: true }, played: 1, until: 1 + SORTING.send * (1 - at) });
    const [ahead, left, right] = [look(start), look(on(true, 0.8)), look(on(false, 0.8))];
    expect(ahead[0]).toBeCloseTo(0, 5);
    expect(ahead[1]).toBeLessThan(-0.02);
    expect(left[0]).toBeLessThan(-0.02);
    expect(right[0]).toBeGreaterThan(0.02);
    const third = { ...startSorting(3, 5, 0), at: 4 };
    const card = chooseCard(third, 1).state;
    expect(card.card).toBe(1);
    expect(look(card)[0]).toBeLessThan(-0.03);
    expect(look(card)[1]).toBeGreaterThan(ahead[1] + 0.02);
    // When all is done it looks up at the child.
    expect(look({ ...start, phase: "finish", at: start.board.things.length })[1]).toBeGreaterThan(-0.02);
  });

  it("leans its lever over the way that a thing goes, and in the third round throws it right over and back", () => {
    const lean = (state: SortState | null) => {
      const [lever, ...more] = named(seen(state), "sortLever");
      expect(more).toHaveLength(0);
      const { out, up, back } = placed(lever);
      expect([out, up, back]).toEqual([expect.closeTo(-SORTER.lever.out, 5), expect.closeTo(SORTER.lever.up, 5), expect.closeTo(0, 5)]);
      return new THREE.Vector3(0, 1, 0).transformDirection(lever.matrix).x;
    };
    const run = { phase: "run", played: 1, until: 1.3 } as const;
    const first = startSorting(1, 5, 0);
    expect(lean(first)).toBeCloseTo(0, 5);
    expect(lean({ ...first, ...run, sent: { yes: true, well: true } })).toBeLessThan(-0.3);
    expect(lean({ ...first, ...run, sent: { yes: false, well: true } })).toBeGreaterThan(0.3);
    const third = startSorting(3, 5, 0);
    expect(lean(third)).toBeLessThan(-0.4);
    for (const yes of [true, false]) expect(lean({ ...third, ...run, sent: { yes, well: true } })).toBeGreaterThan(0.4);
    // While it looks at a card nobody has pulled anything.
    expect(lean({ ...third, ...run, at: 4, card: 0 })).toBeLessThan(-0.4);
  });

  it("makes the thing hop and shine that shows why a card is not the rule, for all to see", () => {
    const state: SortState = { ...startSorting(3, 5, 0), at: 5 };
    const view = newSortView();
    const thing = 2;
    const before = seen(state, view, DT, 0);
    const home = named(before, "toy:")[thing].at.clone();
    view.shown = { thing, since: 0 };
    let [high, light, others] = [0, 0, 0];
    for (let t = 0; t < 4; t += DT) {
      const now = seen(state, view, DT, t);
      named(now, "toy:").forEach((one, i) => {
        const up = one.at.y - named(before, "toy:")[i].at.y;
        if (i === thing) high = Math.max(high, up);
        else others = Math.max(others, Math.abs(up));
        expect(up).toBeGreaterThan(-1e-6);
      });
      for (const glow of now.lights) {
        light = Math.max(light, glow.tint.r);
        expect(Math.hypot(glow.at.x - home.x, glow.at.z - home.z)).toBeLessThan(0.7);
      }
    }
    expect(high).toBeGreaterThan(0.15);
    expect(others).toBeLessThan(0.03);
    expect(light).toBeGreaterThan(0.3);
    // In the end it is quiet again.
    expect(view.shown).toBeNull();
    // With less motion it shines, and stays where it is.
    const calm = newSortView();
    seen(state, calm, DT, 0, true);
    calm.shown = { thing, since: 0 };
    const now = seen(state, calm, DT, 0.3, true);
    expect(named(now, "toy:")[thing].at.y).toBeCloseTo(home.y, 5);
    expect(now.lights.length).toBeGreaterThan(0);
  });

  it("has the rim of the box to press shine all round, and only that, and never when no box is to be pressed", () => {
    const { out, half, front, end } = SORTER.box;
    let [left, right, none] = [0, 0, 0];
    for (const state of all) {
      const lit = { ...state, lit: true };
      const rims = seen(lit).lights.filter((one) => one.piece === "beam");
      const hint = state.phase === "play" ? sortHint(lit) : null;
      if (hint?.kind !== "box") {
        none++;
        expect(rims).toHaveLength(0);
        continue;
      }
      if (hint.yes) left++;
      else right++;
      // Where each stretch begins and ends.
      const ends = rims.flatMap(({ matrix }) => [0, 1].map((x) => placed({ at: new THREE.Vector3(x, 0, 0).applyMatrix4(matrix) })));
      const [outs, backs] = [ends.map((p) => p.out * (hint.yes ? -1 : 1)), ends.map((p) => p.back)];
      expect([Math.min(...outs), Math.max(...outs)]).toEqual([expect.closeTo(out - half, 1), expect.closeTo(out + half, 1)]);
      expect([Math.min(...backs), Math.max(...backs)]).toEqual([expect.closeTo(front, 1), expect.closeTo(end, 1)]);
      // Every stretch begins where another ends, and lies on the rim, not in it.
      for (const p of ends) {
        expect(ends.filter((q) => Math.hypot(q.out - p.out, q.up - p.up, q.back - p.back) < 0.16).length).toBeGreaterThanOrEqual(2);
        expect(p.up).toBeGreaterThan((p.back < 1.46 ? SORTER.box.rows[0].up : SORTER.box.rows[1].up) + 0.12);
        expect(p.up).toBeLessThan(SORTER.box.rows[1].up + 0.2);
      }
      expect(seen({ ...lit, lit: false }).lights).toHaveLength(0);
    }
    expect(Math.min(left, right, none)).toBeGreaterThan(5);
  });

  it("has the knob of the lever shine when that is to be pulled, wherever it is just then, and at no other time", () => {
    let [pulled, not] = [0, 0];
    for (const state of all) {
      if (state.round !== 3) continue;
      const lit = { ...state, lit: true };
      const now = seen(lit);
      const lever = named(now, "sortLever")[0];
      const knob = new THREE.Vector3(0, SORTER.lever.long, 0).applyMatrix4(lever.matrix);
      const shining = now.lights.filter((one) => one.at.distanceTo(knob) < 0.3);
      if (state.phase === "play" && sortHint(lit).kind === "lever") {
        pulled++;
        expect(shining.length).toBeGreaterThan(0);
        for (const one of shining) expect(one.tint.r).toBeGreaterThan(0.4);
      } else {
        not++;
        expect(shining).toHaveLength(0);
      }
      expect(seen({ ...lit, lit: false }).lights).toHaveLength(0);
    }
    expect(Math.min(pulled, not)).toBeGreaterThan(5);
  });

  it("has the picture swell that a thing was sent past, while it is told of", () => {
    const state = all.find((one) => one.round === 2 && one.turn === 2)!;
    const [first, second] = state.board.rule;
    const view = newSortView();
    const wideOf = (now: Seen, feature: string) => wide(named(now, `sign:${feature}`)[0]);
    const usual = wideOf(seen(state, view, DT), first.is);
    view.told = { parts: [first.is], since: 0 };
    let most = 0;
    for (let t = 0; t < 3; t += DT) {
      const now = seen(state, view, DT, t);
      most = Math.max(most, wideOf(now, first.is));
      expect(wideOf(now, second.is)).toBeCloseTo(usual, 5);
    }
    expect(most).toBeGreaterThan(usual * 1.1);
    expect(most).toBeLessThan(usual * 1.25);
    expect(view.told).toBeNull();
    expect(wideOf(seen(state, view, DT), first.is)).toBeCloseTo(usual, 5);
  });

  it("has everything in the boxes hop for joy when a round is won, and stay where it is for whoever wants less motion", () => {
    const won: SortState = { ...startSorting(1, 5, 0), phase: "finish", at: 6 };
    for (const still of [false, true]) {
      const view = newSortView();
      const home = named(seen(won, view, 0, 0, still), "toy:").map((one) => one.at.y);
      const high = home.map(() => 0);
      for (let t = 0; t < 3; t += DT) named(seen(won, view, DT, t, still), "toy:").forEach((one, i) => (high[i] = Math.max(high[i], one.at.y - home[i])));
      for (const up of high) {
        if (still) expect(up).toBeCloseTo(0, 6);
        else expect(up).toBeGreaterThan(0.08);
        expect(up).toBeLessThan(0.2);
      }
    }
  });

  it("has its help on the box or the lever to press, and on none of them when it is a card, for that is a button", () => {
    let [boxes, levers, cards] = [0, 0, 0];
    for (const state of all) {
      const lit = { ...state, lit: true };
      expect(sortGlow({ ...state, lit: false })).toBeNull();
      const glow = sortGlow(lit);
      if (state.phase !== "play") {
        expect(glow).toBeNull();
        continue;
      }
      const hint = sortHint(lit);
      if (hint.kind === "card") {
        cards++;
        expect(glow).toBeNull();
      } else if (hint.kind === "lever") {
        levers++;
        expect(glow!.out).toBeCloseTo(-SORTER.lever.out, 1);
        expect(glow!.up).toBeLessThan(1.3);
      } else {
        boxes++;
        expect(glow!.out).toBeCloseTo((hint.yes ? -1 : 1) * SORTER.box.out, 5);
        expect(glow!.size).toBeGreaterThan(SORTER.box.half * 2);
      }
    }
    expect(Math.min(boxes, levers, cards)).toBeGreaterThan(5);
  });
});

describe("the machine while nobody plays", () => {
  it("stands there with a rule on its sign, things in both boxes that go by it, and more to come", () => {
    const rest = seen(null);
    const [picture, ...more] = named(rest, "sign");
    expect(more).toHaveLength(0);
    const shape = picture.piece.slice(5);
    const sorted = toys(rest).map((toy) => ({ ...toy, ...placed(toy.body) }));
    const [left, right] = [-1, 1].map((side) => sorted.filter(({ out, back }) => back > SORTER.box.front && Math.sign(out) === side));
    expect(left.length).toBeGreaterThanOrEqual(2);
    expect(right.length).toBeGreaterThanOrEqual(2);
    for (const toy of left) expect(toy.shape).toBe(shape);
    for (const toy of right) expect(toy.shape).not.toBe(shape);
    expect(sorted.filter(({ back }) => Math.abs(back) < 0.1).length).toBeGreaterThanOrEqual(2);
  });

  it("looks at whoever comes by, and about itself when there is nobody", () => {
    const eyes = (time: number, by: { x: number; y: number; z: number } | null, still = false) => {
      const things: Drawn<SortPiece>[] = [];
      drawSorting((piece, matrix) => piece === "pupil" && things.push({ piece, matrix, at: new THREE.Vector3().setFromMatrixPosition(matrix), tint: new THREE.Color() }), () => {}, null, newSortView(), 0, time, still, by);
      return placed(things[0]).out + SORTER.face.apart;
    };
    expect(eyes(0, sorterSpot(-7, 1, -4))).toBeLessThan(-0.03);
    expect(eyes(0, sorterSpot(7, 1, -4))).toBeGreaterThan(0.03);
    expect(eyes(0, sorterSpot(0, 1, -6))).toBeCloseTo(0, 5);
    const alone = Array.from({ length: 40 }, (_, i) => eyes(i / 2, null));
    expect(Math.min(...alone)).toBeLessThan(-0.02);
    expect(Math.max(...alone)).toBeGreaterThan(0.02);
    expect(new Set(Array.from({ length: 40 }, (_, i) => eyes(i / 2, null, true))).size).toBe(1);
  });

  it("does not stir by itself for whoever wants less motion, nor does the game", () => {
    for (const state of [null, startSorting(1, 9, 0), { ...startSorting(3, 9, 0), at: 5, lit: true }]) {
      const [a, b] = [seen(state, newSortView(), 0, 1, true), seen(state, newSortView(), 0, 2.3, true)];
      expect(a.things.map((one) => one.matrix.elements)).toEqual(b.things.map((one) => one.matrix.elements));
      expect(a.lights.map((one) => one.tint.r)).toEqual(b.lights.map((one) => one.tint.r));
    }
  });
});
