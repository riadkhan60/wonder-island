/** The little pictures of Skylark Airfield: what they show is what is true in the games. */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { startHighLow } from "@/game/logic/highLow";
import { LOADING, startLevelLoad } from "@/game/logic/levelLoad";
import { startSkyDrawing } from "@/game/logic/skyDrawing";
import { CONTINENTS, CONTINENT_IDS, continent } from "@/game/world/airfield/continents";
import { apart } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { PLANES, SMOKE } from "../../canvas/worlds/airfield/palette";
import { AirfieldView, BigPinwheel, ContinentArt, DrawnKite, LevelHolds, LittleCloud, LittleGlider, LittlePlane, ParcelDrop, PhotoOfHeart, PlaneThroughRing, TwoHeights } from "./airfieldArt";

const drawn = (art: ReactElement) => renderToStaticMarkup(createElement("svg", null, art));
/** What is written on the parts of a picture that carry a number, from the first to the last as they are drawn. */
const numbers = (html: string, name: string): { n: number; x: number; y: number }[] =>
  [...html.matchAll(new RegExp(`data-${name}="(\\d+)"[^>]*transform="translate\\((-?[\\d.]+) (-?[\\d.]+)\\)`, "g"))].map(([, n, x, y]) => ({ n: Number(n), x: Number(x), y: Number(y) }));
const written = (html: string) => [...html.matchAll(/>(\d+)<\/text>/g)].map((m) => Number(m[1]));
type Spot = readonly [number, number];
const shapes = (d: string): Spot[][] => d.split("M").slice(1).map((one) => [...one.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const));

describe("the pictures of the six games", () => {
  it("count on in Sky Drawing's as the first picture does: in twos, from an odd number, puff after puff along the smoke", () => {
    const html = drawn(createElement(DrawnKite));
    const puffs = numbers(html, "puff");
    expect(puffs.length).toBeGreaterThanOrEqual(4);
    expect(written(html)).toEqual(puffs.map(({ n }) => n));
    const { by } = startSkyDrawing(0, 1, 0);
    puffs.forEach(({ n }, i) => expect(n - puffs[0].n).toBe(i * by));
    expect(puffs[0].n % 2).toBe(1);
    // The smoke goes from the first to the next and the next, and has not got to the last yet.
    const [line] = shapes(/data-smoke="" d="([^"]+)"/.exec(html)![1]);
    puffs.slice(0, -1).forEach(({ x, y }, i) => expect(line[i]).toEqual([x, y]));
    const end = line[line.length - 1];
    const last = puffs[puffs.length - 1];
    expect(Math.hypot(end[0] - last.x, end[1] - last.y)).toBeGreaterThan(5);
    expect(html).toContain(SMOKE[0]);
  });

  it("have the higher number higher up in High and Low's, made of the same digits as the lower one", () => {
    const html = drawn(createElement(TwoHeights));
    const plates = numbers(html, "plate");
    expect(plates).toHaveLength(2);
    expect(written(html)).toEqual(plates.map(({ n }) => n));
    const [low, high] = [...plates].sort((a, b) => a.n - b.n);
    // Up is towards 0 in a picture.
    expect(high.y).toBeLessThan(low.y - 12);
    expect([...String(high.n)].sort()).toEqual([...String(low.n)].sort());
    // Such numbers as the game asks for.
    const asked = [0, 1, 2].flatMap((played) => [1, 2, 3, 4, 5, 6].flatMap((seed) => startHighLow(played, seed, 0).planes.map(({ n }) => n)));
    for (const { n } of plates) {
      expect(n).toBeGreaterThanOrEqual(Math.min(...asked));
      expect(n).toBeLessThanOrEqual(Math.max(...asked));
      expect(n % 10).toBe(0);
    }
  });

  it("have her truly level in Level Load's: one crate far out against two nearer in", () => {
    const html = drawn(createElement(LevelHolds));
    const steps = (end: string) => [...html.matchAll(new RegExp(`data-crate="${end}-(\\d)"`, "g"))].map((m) => Number(m[1]));
    const [nose, tail] = [steps("nose"), steps("tail")];
    const sum = (all: number[]) => all.reduce((total, one) => total + one, 0);
    expect(nose.length).toBeGreaterThan(0);
    expect(tail.length).toBeGreaterThan(0);
    expect(nose.length).not.toBe(tail.length);
    expect(sum(nose)).toBe(sum(tail));
    for (const step of [...nose, ...tail]) expect(step).toBeLessThanOrEqual(LOADING.steps);
    // It is a load of the game's: Rufus loads one end like that.
    const loads = [1, 2].flatMap((played) => [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => startLevelLoad(played, seed, 0).loads.map(({ theirs }) => [...theirs].sort().join())));
    expect(loads.some((theirs) => theirs === [...nose].sort().join() || theirs === [...tail].sort().join())).toBe(true);
  });

  it("have a parcel coming down on Africa, as it is cut in the World Garden, in World Post's", () => {
    const html = drawn(createElement(ParcelDrop));
    expect(html).toContain(/<path data-land="africa" d="([^"]+)"/.exec(drawn(createElement(ContinentArt, { id: "africa" })))![1]);
    expect(html).toContain("data-parcel");
  });

  it("show the heart from straight above on the photo of Photo Flight's, and Milo's own plane in the ring of Ring Race's", () => {
    expect(drawn(createElement(PhotoOfHeart))).toContain("data-photo");
    const race = drawn(createElement(PlaneThroughRing));
    expect(race).toContain(PLANES.milo.color);
    // She goes through it: one half of the ring is behind her and the other in front.
    expect(race.indexOf('data-ring="behind"')).toBeLessThan(race.indexOf("data-plane"));
    expect(race.indexOf('data-ring="before"')).toBeGreaterThan(race.indexOf("data-plane"));
  });
});

describe("the other pictures of the airfield", () => {
  it("draw a plane in the colors of whoever flies it", () => {
    for (const [who, { color, tip }] of Object.entries(PLANES)) {
      const html = drawn(createElement(LittlePlane, { x: 24, y: 24, coat: PLANES[who as keyof typeof PLANES] }));
      expect(html, who).toContain(color);
      expect(html, who).toContain(tip);
    }
    // Milo is in his own unless she is to be empty.
    const his = drawn(createElement(LittlePlane, { x: 24, y: 24, pilot: true }));
    expect(his.length).toBeGreaterThan(drawn(createElement(LittlePlane, { x: 24, y: 24 })).length);
  });

  it("draw a white cloud with an edge that is seen on a white button", () => {
    const [edge, inside] = [...drawn(createElement(LittleCloud, { x: 24, y: 24 })).matchAll(/<g fill="(#[0-9a-f]{3,6})"/g)].map((m) => m[1]);
    expect(inside).toBe("#fff");
    expect(apart(edge, "#ffffff")).toBeGreaterThan(0.15);
  });

  it("draw a little glider in the colors of the models, spread out on the skin between its arms and legs", () => {
    const html = drawn(createElement(LittleGlider));
    const { fur, belly, stripe, skin, hem, earInside, nose } = FRIENDS.glider;
    for (const colour of [fur, belly, stripe, skin, hem, earInside, nose]) expect(html).toContain(colour);
    expect([...html.matchAll(/fill="#3b2a33"/g)]).toHaveLength(2);
  });

  it("have a pinwheel of four sails, no two beside each other alike", () => {
    const sails = [...drawn(createElement(BigPinwheel)).matchAll(/data-sail="\d" fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]);
    expect(sails).toHaveLength(4);
    sails.forEach((colour, i) => expect(apart(colour, sails[(i + 1) % 4])).toBeGreaterThan(0.1));
  });

  it("show the airfield itself with its tower, a hangar, the runway and a plane over them", () => {
    const html = drawn(createElement(AirfieldView));
    for (const part of ["tower", "hangar", "runway", "plane"]) expect(html, part).toContain(`data-${part}`);
  });
});

describe("a continent as a picture", () => {
  it("is cut like the one in the World Garden, every land of it, and fills the picture without being pulled out of shape", () => {
    const seen = new Set<string>();
    for (const id of CONTINENT_IDS) {
      const { lands } = continent(id);
      const html = drawn(createElement(ContinentArt, { id }));
      const cut = shapes(/<path data-land="[^"]+" d="([^"]+)"/.exec(html)![1]);
      expect(cut.map((land) => land.length), id).toEqual(lands.map((land) => land.length));
      const box = (all: readonly Spot[][]) => {
        const flat = all.flat();
        const [xs, ys] = [flat.map(([x]) => x), flat.map(([, y]) => y)];
        return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      };
      const [is, map] = [box(cut), box(lands.map((land) => land.map(({ x, z }) => [x, z] as const)))];
      const scale = (is.right - is.left) / (map.right - map.left);
      cut.forEach((land, l) => land.forEach(([x, y], i) => {
        expect(x - is.left, `${id} ${l} ${i}`).toBeCloseTo((lands[l][i].x - map.left) * scale, 1);
        expect(y - is.top, `${id} ${l} ${i}`).toBeCloseTo((lands[l][i].z - map.top) * scale, 1);
      }));
      // In the middle, as large as there is room for.
      expect(is.left + is.right, id).toBeCloseTo(48, 1);
      expect(is.top + is.bottom, id).toBeCloseTo(48, 1);
      expect(Math.max(is.right - is.left, is.bottom - is.top), id).toBeCloseTo(41, 1);
      seen.add(html);
    }
    expect(seen.size).toBe(CONTINENTS.length);
  });
});
