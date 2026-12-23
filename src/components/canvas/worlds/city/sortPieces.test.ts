import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SORT_FEATURES } from "@/game/logic/sortMachine";
import { featureSign, type Outline } from "@/game/world/city/signs";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, frontAt, paintedIn, ready, runs, triangles } from "@/test/models";
import { topAt } from "../../lib/geometry";
import { ENAMEL, SORT_PAINT } from "./palette";
import { SORTER, thingSpot, sorterSpot, TOY_SIZE } from "./play";
import { BOW_AT, buildAskSign, buildCoat, buildFeature, buildNotSign, buildPlusSign, buildPupil, buildRamp, buildSlat, buildSorter, buildSortLever, buildToy, buildToyBow, SIGN_OFF } from "./sortPieces";

const SHAPES = ["round", "square", "pointed"] as const;
const COATS = ["striped", "spotted"] as const;
const size = (model: THREE.BufferGeometry) => bounds(corners(model)).getSize(new THREE.Vector3());
/** How wide a model is seen from the front at a height. */
function wideAt(model: THREE.BufferGeometry, y: number): number {
  let wide = 0;
  for (let x = -0.6; x <= 0.6; x += 0.01) if (frontAt(model, x, y) !== null) wide += 0.01;
  return wide;
}

describe("the things on Pascal's belt", () => {
  it("are light enough for a phone, and made as one batch wants them", () => {
    const most: [name: string, model: THREE.BufferGeometry, triangles: number][] = [
      ...SHAPES.map((shape) => [shape, buildToy(shape), 340] as [string, THREE.BufferGeometry, number]),
      ...SHAPES.flatMap((shape) => COATS.map((coat) => [`${coat} ${shape}`, buildCoat(shape, coat), 300] as [string, THREE.BufferGeometry, number])),
      ["bow", buildToyBow(), 300], ["slat", buildSlat(), 13], ["pupil", buildPupil(), 90], ["lever", buildSortLever(), 200], ["ramp", buildRamp(-1), 80],
      ...SORT_FEATURES.map((feature) => [feature, buildFeature(feature), 260] as [string, THREE.BufferGeometry, number]),
      ["not", buildNotSign(), 260], ["plus", buildPlusSign(), 80], ["ask", buildAskSign(), 200],
    ];
    for (const [name, model, limit] of most) {
      ready(model);
      expect(triangles(model), name).toBeLessThan(limit);
    }
  });

  it("stand on the ground, are one across, and white, for the colour that each is given", () => {
    for (const shape of SHAPES) {
      const model = buildToy(shape);
      const all = bounds(corners(model));
      expect(all.min.y, shape).toBeCloseTo(0, 2);
      expect(all.max.x - all.min.x, shape).toBeGreaterThan(0.86);
      expect(all.max.x - all.min.x, shape).toBeLessThan(1.02);
      expect(all.max.x + all.min.x, shape).toBeCloseTo(0, 2);
      expect(all.max.y, shape).toBeGreaterThan(0.86);
      expect(all.max.y, shape).toBeLessThan(1.08);
      for (const face of facesOf(model)) expect(face.is("#ffffff"), shape).toBe(true);
    }
  });

  it("are told apart by their outlines alone: one is round, one square, and one comes to a point", () => {
    const [round, square, pointed] = SHAPES.map(buildToy);
    expect(wideAt(round, 0.5)).toBeGreaterThan(0.93);
    expect(wideAt(round, 0.93)).toBeLessThan(0.6);
    expect(wideAt(round, 0.07)).toBeLessThan(0.6);
    for (const y of [0.12, 0.45, 0.78]) expect(wideAt(square, y)).toBeGreaterThan(0.86);
    expect(wideAt(pointed, 0.1)).toBeGreaterThan(0.86);
    expect(wideAt(pointed, 0.55)).toBeLessThan(0.62);
    expect(wideAt(pointed, 0.93)).toBeLessThan(0.2);
  });

  it("have a coat that lies on them like paint, seen from every side", () => {
    for (const shape of SHAPES) {
      const body = buildToy(shape);
      /** How far a point lies outside the body, over its skin. */
      const over = ({ x, y, z }: THREE.Vector3) => {
        if (shape === "round") return Math.hypot(x, y - 0.5, z) - 0.5;
        if (shape === "square") return Math.max(Math.abs(x), Math.abs(y - 0.46), Math.abs(z)) - 0.46;
        // The side of the pointed one leans in by as much for every step up.
        return (Math.hypot(x, z) - (0.46 - ((y - 0.13) * 0.425) / 0.87)) * 0.898;
      };
      for (const coat of COATS) {
        const model = buildCoat(shape, coat);
        for (const p of corners(model)) {
          expect(over(p), `${coat} ${shape}`).toBeGreaterThan(-0.002);
          expect(over(p), `${coat} ${shape}`).toBeLessThan(0.03);
        }
        for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          const [skin, on] = [body, model].map((one) => one.clone().rotateY(turn));
          let [covered, all] = [0, 0];
          for (let y = 0.06; y < 0.95; y += 0.045) {
            for (let x = -0.46; x <= 0.46; x += 0.04) {
              const [under, coated] = [frontAt(skin, x, y), frontAt(on, x, y)];
              if (under === null) continue;
              all++;
              // What lies behind the body is on the far side of it.
              if (coated !== null && coated > under - 0.02) covered++;
            }
          }
          expect(covered / all, `${coat} ${shape} turned ${turn}`).toBeGreaterThan(0.16);
          expect(covered / all, `${coat} ${shape} turned ${turn}`).toBeLessThan(0.55);
        }
      }
    }
  });

  it("have stripes that go right round, one over the other, and spots that do not", () => {
    for (const shape of SHAPES) {
      const body = buildToy(shape);
      const models = { striped: buildCoat(shape, "striped"), spotted: buildCoat(shape, "spotted") };
      const seen = (coat: (typeof COATS)[number], x: number, y: number) => {
        const over = frontAt(models[coat], x, y);
        return over !== null && over > frontAt(body, x, y)! - 0.02;
      };
      const up = Array.from({ length: 90 }, (_, i) => 0.05 + i * 0.01);
      // Up the middle: body, stripe, body, stripe, body, stripe, body.
      expect(runs(up.map((y) => seen("striped", 0.03, y))), shape).toBeGreaterThanOrEqual(6);
      // A stripe is there all the way across; no line across meets nothing but spot.
      const stripe = up.filter((y) => seen("striped", 0.03, y));
      const halves = new Map<number, number>();
      const half = (y: number) => halves.get(y) ?? halves.set(y, wideAt(body, y) / 2 - 0.05).get(y)!;
      const whole = (coat: (typeof COATS)[number], y: number) => Array.from({ length: 11 }, (_, i) => seen(coat, (i / 5 - 1) * half(y), y)).every(Boolean);
      expect(stripe.filter((y) => whole("striped", y)).length / stripe.length, shape).toBeGreaterThan(0.55);
      for (const y of up.filter((y, i) => i % 6 === 0 && half(y) > 0.15)) expect(whole("spotted", y), shape).toBe(false);
    }
  });

  it("have a bow where it hides no more than it must: on top, and on the pointed one under its tip", () => {
    const bow = bounds(corners(buildToyBow()));
    expect(bow.max.x - bow.min.x).toBeCloseTo(1, 1);
    expect(bow.max.x + bow.min.x).toBeCloseTo(0, 3);
    for (const shape of SHAPES) {
      const body = bounds(corners(buildToy(shape)));
      const { y, z } = BOW_AT[shape];
      if (shape === "pointed") {
        // Before the surface there, and the tip is over it.
        const high = (bow.max.y - bow.min.y) * 0.62;
        expect(y + high / 2).toBeLessThan(body.max.y - 0.05);
        expect(z).toBeGreaterThan(frontAt(buildToy(shape), 0, y)!);
      } else {
        expect(y).toBeGreaterThan(body.max.y - 0.02);
        expect(y).toBeLessThan(body.max.y + 0.3);
      }
    }
    expect(size(buildToyBow()).z).toBeGreaterThan(0.08);
  });

  it("have colours on which every coat and every bow is plain to see, and which nobody takes for each other", () => {
    SORT_PAINT.toys.forEach((toy, i) => {
      expect(apart(toy, SORT_PAINT.coat)).toBeGreaterThan(0.25);
      expect(lightness(SORT_PAINT.coat) - lightness(toy)).toBeGreaterThan(0.2);
      expect(apart(toy, SORT_PAINT.bow)).toBeGreaterThan(0.15);
      for (const under of [SORT_PAINT.belt, SORT_PAINT.inside]) expect(apart(toy, under)).toBeGreaterThan(0.2);
      for (const other of SORT_PAINT.toys.slice(i + 1)) expect(apart(toy, other)).toBeGreaterThan(0.1);
    });
  });
});

describe("the pictures on the machine's sign", () => {
  it("are the very ones of the buttons, one across, in ink and in paler ink, and look south", () => {
    const wide = (outlines: readonly Outline[]) => Math.max(...outlines.flat().map(([x]) => x)) - Math.min(...outlines.flat().map(([x]) => x));
    for (const feature of SORT_FEATURES) {
      const model = buildFeature(feature);
      const { ink, pale } = featureSign(feature);
      const inked = bounds(paintedIn(model, SORT_PAINT.ink));
      expect(inked.max.x - inked.min.x, feature).toBeCloseTo(wide(ink) / 2, 3);
      expect(paintedIn(model, SORT_PAINT.pale).length > 0, feature).toBe(pale.length > 0);
      for (const face of facesOf(model)) expect(face.looks.z, feature).toBeGreaterThan(-0.01);
      expect(size(model).z).toBeLessThan(0.05);
    }
    const no = buildNotSign();
    expect(size(no).x).toBeCloseTo(size(no).y, 1);
    expect(paintedIn(no, SORT_PAINT.no)).toHaveLength(corners(no).length);
    expect(apart(SORT_PAINT.no, SORT_PAINT.ink)).toBeGreaterThan(0.2);
    expect(apart(SORT_PAINT.ink, SORT_PAINT.sign)).toBeGreaterThan(0.4);
    // The paler ink is plainly there, and plainly not what is meant.
    expect(apart(SORT_PAINT.pale, SORT_PAINT.sign)).toBeGreaterThan(0.1);
    expect(apart(SORT_PAINT.ink, SORT_PAINT.pale)).toBeGreaterThan(0.3);
    // One lies over the other: the red over the ink, and all of them before the sign.
    expect(SIGN_OFF.picture).toBeGreaterThan(0.004);
    expect(SIGN_OFF.no).toBeGreaterThan(SIGN_OFF.picture + 0.01);
  });
});

describe("the bench of the Sorting Machine", () => {
  const bench = buildSorter();
  /** The top of it at a place, as the measures have it. */
  const top = (out: number, back: number) => topAt(bench, out, -back);

  it("is one model of modest size, for it is always there", () => {
    ready(bench);
    expect(triangles(bench)).toBeLessThan(1900);
  });

  it("has a top under everything that ever stands on it, just where it stands", () => {
    const { x, y, z } = sorterSpot(0, 0, 0);
    const stands = (spot: { x: number; y: number; z: number }, what: string) => {
      for (const [dx, dz] of [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]]) expect(top(spot.x - x + dx, -(spot.z - z) + dz)! - (spot.y - y), what).toBeCloseTo(0, 1);
      expect(Math.abs(top(spot.x - x, -(spot.z - z))! - (spot.y - y)), what).toBeLessThan(0.02);
    };
    for (let place = 0; place <= 4.6; place += 0.2) stands(thingSpot({ on: "belt", at: place, yes: false }, 0), `belt ${place}`);
    for (const yes of [true, false]) for (let place = 0; place < 4; place++) stands(thingSpot({ on: "tray", at: place, yes }, 0), `box ${place}`);
  });

  it("has two boxes in two colours with low rims, over which the things in them are seen whole", () => {
    const { out, half, front } = SORTER.box;
    for (const side of [-1, 1]) {
      const rim = top(side * out, front + 0.03)!;
      expect(rim).toBeGreaterThan(SORTER.box.rows[0].up + 0.05);
      expect(rim).toBeLessThan(SORTER.box.rows[0].up + 0.2);
      for (const edge of [out - half + 0.03, out + half - 0.03]) expect(top(side * edge, 1.4)!).toBeGreaterThan(SORTER.box.rows[0].up + 0.05);
    }
    for (const [paint, side] of [[SORT_PAINT.boxes.yes, -1], [SORT_PAINT.boxes.no, 1]] as const) {
      const painted = bounds(paintedIn(bench, paint).filter((p) => -p.z > front - 0.01));
      expect(side * (side > 0 ? painted.min.x : painted.max.x)).toBeGreaterThan(0);
    }
    expect(apart(SORT_PAINT.boxes.yes, SORT_PAINT.boxes.no)).toBeGreaterThan(0.2);
  });

  it("has a blank sign over the left box, with room for two pictures, and nothing before it but what stands in the box", () => {
    const { sign } = SORTER;
    for (const [dx, dy] of [[0.02, 0], [-0.75, 0.42], [0.75, 0.44], [-0.75, -0.44], [0.75, -0.42]]) {
      expect(frontAt(bench, -sign.out + dx, sign.up + dy)!).toBeCloseTo(-sign.back, 2);
    }
    const plate = bounds(paintedIn(bench, SORT_PAINT.sign));
    expect(plate.max.x - plate.min.x).toBeGreaterThan(sign.half * 2 - 0.05);
    expect(plate.max.y - plate.min.y).toBeGreaterThan(sign.high * 2 - 0.05);
    // There is none over the other.
    expect(top(sign.out, sign.back)).toBeNull();
  });

  it("has a round face with two eyes between the boxes, over the highest thing that comes to the gate", () => {
    const { face } = SORTER;
    const eyes = bounds(paintedIn(bench, SORT_PAINT.eye));
    expect(eyes.max.x).toBeCloseTo(-eyes.min.x, 3);
    expect(frontAt(bench, face.apart, face.up)!).toBeGreaterThan(-face.back - 0.12);
    expect(frontAt(bench, face.apart, face.up)!).toBeLessThan(-face.back + 0.06);
    // Seen from where the camera is, a big thing with a bow at the gate comes up no higher than under the eyes.
    const seen = (up: number, back: number) => up * Math.cos(0.5) + back * Math.sin(0.5);
    expect(seen(eyes.min.y, face.back)).toBeGreaterThan(seen(SORTER.belt.up + TOY_SIZE.big + 0.25, 0));
    // It stands between the boxes and in neither of them.
    const head = bounds(paintedIn(bench, SORT_PAINT.head));
    expect(Math.max(-head.min.x, head.max.x)).toBeLessThan(SORTER.box.out - SORTER.box.half);
  });

  it("has a head and a body in colours of their own: of neither box, since those say left and right, and no yellow head over a blue body", () => {
    const hue = (colour: string) => new THREE.Color(colour).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).h * 360;
    const between = (a: string, b: string) => Math.min(Math.abs(hue(a) - hue(b)), 360 - Math.abs(hue(a) - hue(b)));
    const { head, body, boxes } = SORT_PAINT;
    for (const box of [boxes.yes, boxes.no]) for (const own of [head, body]) expect(between(own, box), `${own} beside ${box}`).toBeGreaterThan(40);
    // With two round eyes in rims it would look like somebody from a film, and everybody here is our own.
    expect(between(head, ENAMEL.yellow)).toBeGreaterThan(60);
    expect(between(body, ENAMEL.blue)).toBeGreaterThan(30);
  });

  it("has a chute from the belt to each box, in the colour of that box, a little under the way that things take", () => {
    for (const side of [-1, 1] as const) {
      const ramp = buildRamp(side);
      expect(paintedIn(ramp, side < 0 ? SORT_PAINT.boxes.yes : SORT_PAINT.boxes.no)).toHaveLength(corners(ramp).length);
      const origin = sorterSpot(0, 0, 0);
      for (let t = 0.31; t < 0.55; t += 0.04) {
        const p = thingSpot({ on: "way", at: t, yes: side < 0 }, 0);
        const under = topAt(ramp, p.x - origin.x, p.z - origin.z)!;
        expect(p.y - origin.y - under, `${side} ${t}`).toBeGreaterThan(0);
        expect(p.y - origin.y - under, `${side} ${t}`).toBeLessThan(0.05);
      }
    }
  });

  it("has a lever that turns on its box before the left one, as long as the measures have it, with a knob at its end", () => {
    const lever = bounds(corners(buildSortLever()));
    const { lever: measures } = SORTER;
    expect(lever.max.y).toBeGreaterThan(measures.long);
    expect(lever.max.y).toBeLessThan(measures.long + 0.16);
    expect(lever.min.y).toBeGreaterThan(-0.12);
    const box = top(-measures.out - 0.4, 0)!;
    expect(box).toBeGreaterThan(measures.up - 0.12);
    expect(box).toBeLessThan(measures.up + 0.02);
  });
});
