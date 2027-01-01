import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { triangles } from "@/test/models";
import { finish } from "../lib/background";
import { at, ball, box, cone, cylinder, madeAt, madeOf, merge, paint, paintGradient } from "../lib/geometry";
import { withSimpleShadow } from "../lib/shadows";
import { SURFACES } from "../lib/surfaces";
import { LANDMARK_PIECES } from "../worlds/castle/landmarks";
import { buildTopiary } from "../worlds/castle/parkModels";
import { withShade } from "../worlds/castle/shade";
import { buildFrostTree } from "../worlds/snow/models";
import { NEEDLES } from "./leafPicture";
import { CARD_NUMBERS, leavesOf, RUN, unfolded, type Leaves } from "./leafPoints";

const crown = (geometry: THREE.BufferGeometry) => madeOf(paintGradient(geometry, "#bdbdbd", "#ffffff", 1, 0.045), "crown");
const trunk = () => madeOf(paint(at(cylinder(0.2, 0.3, 2), { p: [0, 1, 0] }), "#8a5a3c"), "bark");
const roundTree = () => merge([trunk(), crown(at(ball(1.3, 2), { p: [0, 3, 0] }))]);

const grown = (geometry: THREE.BufferGeometry): Leaves => {
  const leaves = finish(leavesOf(geometry));
  if (!leaves) throw new Error("No leaves grow on this.");
  return leaves;
};

interface Card {
  at: THREE.Vector3;
  size: number;
  flat: THREE.Vector3;
  color: THREE.Color;
  tone: number;
  tint: number;
  sway: number;
  cluster: number;
  rank: number;
}

/** Every card of a model, read as the shader reads it. */
function cardsOf({ cards, parts }: Leaves): Card[] {
  return parts.flatMap(({ first, count }) =>
    Array.from({ length: count }, (_, i) => {
      const n = Array.from(cards.subarray((first + i) * CARD_NUMBERS, (first + i + 1) * CARD_NUMBERS));
      return {
        at: new THREE.Vector3(n[0], n[1], n[2]),
        size: n[3],
        flat: new THREE.Vector3(...unfolded(n[4], n[5])),
        color: new THREE.Color(n[8], n[9], n[10]),
        tone: n[11],
        tint: n[12],
        sway: n[13],
        cluster: Math.floor(n[15]),
        rank: n[15] % 1,
      };
    }),
  );
}

describe("the leaves of a tree", () => {
  it("stand on its crown, and nowhere on its trunk", () => {
    const cards = cardsOf(grown(roundTree()));
    expect(cards.length).toBeGreaterThan(200);
    for (const card of cards) {
      const out = card.at.distanceTo(new THREE.Vector3(0, 3, 0));
      expect(out).toBeGreaterThan(1.2);
      expect(out).toBeLessThan(1.42);
    }
  });

  it("are none where there is no crown, or hardly any", () => {
    expect(finish(leavesOf(trunk()))).toBeNull();
    expect(finish(leavesOf(merge([trunk(), crown(at(ball(0.12, 1), { p: [0, 2, 0] }))])))).toBeNull();
    expect(finish(leavesOf(new THREE.BoxGeometry()))).toBeNull();
  });

  it("are none on a bush that is clipped into a twist: its roll is thinner than they are, and would come apart", () => {
    expect(cardsOf(grown(buildTopiary(0))).length).toBeGreaterThan(100);
    const twist = buildTopiary(1);
    expect(finish(leavesOf(twist))).toBeNull();
    // It is clipped as close as moss, and painted like it: all of it that is green.
    const made = Array.from({ length: twist.attributes.position.count }, (_, i) => SURFACES[madeAt(twist, i)]);
    expect(made).not.toContain("crown");
    expect(made.filter((surface) => surface === "moss").length / made.length).toBeGreaterThan(0.5);
  });

  it("are the same every time", () => {
    expect(grown(roundTree()).cards).toEqual(grown(roundTree()).cards);
  });

  it("do not hide inside another lump of the crown", () => {
    const [a, b] = [new THREE.Vector3(0, 3, 0), new THREE.Vector3(1.1, 2.6, 0)];
    const cards = cardsOf(grown(merge([crown(at(ball(1.3, 2), { p: [0, 3, 0] })), crown(at(ball(0.8, 2), { p: [1.1, 2.6, 0] }))])));
    const inside = cards.filter((card) => card.at.distanceTo(a) < 1.18 || card.at.distanceTo(b) < 0.7);
    expect(inside.length).toBe(0);
    // Both lumps have some.
    expect(cards.filter((card) => Math.abs(card.at.distanceTo(b) - 0.8) < 0.15).length).toBeGreaterThan(40);
  });

  it("grow where one roof of leaves hangs over another", () => {
    const roof = (y: number, wide: number) => crown(at(ball(wide, 2), { p: [0, y, 0], s: [1, 0.2, 1] }));
    const cards = cardsOf(grown(merge([roof(3, 1), roof(4.5, 1.6)])));
    expect(cards.filter(({ at: { y } }) => y > 3 && y < 3.4).length).toBeGreaterThan(20);
  });

  it("are spread evenly over all of it, however few of them are taken from the beginning", () => {
    const leaves = grown(roundTree());
    const cards = cardsOf(leaves);
    for (const share of [1 / 8, 1 / 4, 1 / 2, 1]) {
      const some = cards.slice(0, Math.round(cards.length * share));
      // As far apart as so many points on a ball can be, but for a third.
      const best = Math.sqrt((4 * Math.PI * 1.3 ** 2) / some.length);
      for (const [i, card] of some.entries()) {
        const next = Math.min(...some.filter((_, j) => j !== i).map((other) => other.at.distanceTo(card.at)));
        expect(next, `${share}`).toBeGreaterThan(best * 0.5);
        expect(next, `${share}`).toBeLessThan(best * 1.7);
      }
    }
  });

  it("are counted by how far on they are in the list", () => {
    const cards = cardsOf(grown(roundTree()));
    cards.forEach(({ rank }, i) => expect(rank).toBeCloseTo((i + 0.5) / cards.length, 4));
  });

  it("begin at a run of cards of their own in each part of the tree, and what is left of the last run is nothing", () => {
    const { cards, parts } = grown(roundTree());
    expect(cards.length % (RUN * CARD_NUMBERS)).toBe(0);
    for (const { first, count } of parts) {
      expect(first % RUN).toBe(0);
      for (let i = first + count; i % RUN !== 0; i++) expect(cards[i * CARD_NUMBERS + 3]).toBe(0);
    }
  });

  it("keep clear of fruit and blossom", () => {
    const apple = new THREE.Vector3(0, 3, 1.3);
    const fruit = madeOf(paint(at(ball(0.13, 1), { p: [0, 3, 1.3] }), "#e2574c"), "painted");
    const near = (geometry: THREE.BufferGeometry) => cardsOf(grown(geometry)).filter((card) => card.at.distanceTo(apple) < 0.13 + card.size * 0.35).length;
    expect(near(roundTree())).toBeGreaterThan(2);
    expect(near(merge([roundTree(), fruit]))).toBe(0);
  });

  it("do not grow through the snow that lies on them", () => {
    const tier = (radius: number, high: number, y: number) => at(cone(radius, high, 12), { p: [0, y, 0] });
    const pine = merge([madeOf(paint(tier(1.2, 1.6, 1.8), "#3f8f5f"), "needle"), madeOf(paint(tier(0.8, 1.1, 2.12), "#ffffff"), "snow")]);
    const cards = cardsOf(grown(pine));
    expect(cards.length).toBeGreaterThan(60);
    const cap = new THREE.ConeGeometry(0.8, 1.1, 12).translate(0, 2.12, 0);
    const point = new THREE.Vector3();
    const near = cards.filter((card) => {
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let least = Infinity;
      for (let k = 0; k < triangles(cap); k++) {
        const [i, j, l] = [0, 1, 2].map((n) => cap.index!.getX(k * 3 + n));
        new THREE.Triangle(a.fromBufferAttribute(cap.attributes.position, i), b.fromBufferAttribute(cap.attributes.position, j), c.fromBufferAttribute(cap.attributes.position, l)).closestPointToPoint(card.at, point);
        least = Math.min(least, point.distanceTo(card.at));
      }
      return least < card.size * 0.3;
    });
    expect(near.length).toBe(0);
  });

  it("grow over snow that lies inside the crown, all about the corners of it that look out", () => {
    const tree = buildFrostTree();
    const cards = cardsOf(grown(tree));
    const top = (some: Card[]) => some.filter((card) => card.at.y > 3.45).length;
    const bare = cardsOf(grown(crown(at(ball(1.22, 2), { p: [0, 2.75, 0], s: [1, 0.94, 1] }))));
    expect(top(bare)).toBeGreaterThan(20);
    expect(top(cards)).toBeGreaterThan(top(bare) * 0.45);
    // The great ball, the two small ones, and the corners of the snow outside all three.
    const balls: [THREE.Vector3, number][] = [
      [new THREE.Vector3(0, 2.75, 0), 1.22],
      [new THREE.Vector3(0.9, 2.2, 0.3), 0.7],
      [new THREE.Vector3(-0.78, 2.3, -0.5), 0.62],
    ];
    const { position } = tree.attributes;
    const corners = Array.from({ length: position.count }, (_, i) => i)
      .filter((i) => madeAt(tree, i) === SURFACES.indexOf("snow"))
      .map((i) => new THREE.Vector3().fromBufferAttribute(position, i))
      .filter((corner) => balls.every(([middle, radius]) => corner.distanceTo(middle) > radius));
    expect(corners.length).toBeGreaterThan(3);
    for (const corner of corners) expect(Math.min(...cards.map((card) => card.at.distanceTo(corner) / card.size))).toBeGreaterThan(0.4);
  });

  it("are tufts on needles and leaves on all else", () => {
    const pine = cardsOf(grown(madeOf(paint(at(cone(1.2, 2, 12), { p: [0, 2, 0] }), "#3f8f5f"), "needle")));
    expect(pine.every(({ cluster }) => cluster === NEEDLES)).toBe(true);
    const round = cardsOf(grown(roundTree()));
    expect(new Set(round.map(({ cluster }) => cluster))).toEqual(new Set([0, 1, 2]));
  });

  it("have the color, the tint and the sway of the crown where they stand", () => {
    const cards = cardsOf(grown(roundTree()));
    const [low, high] = [cards.filter(({ at: { y } }) => y < 2.2), cards.filter(({ at: { y } }) => y > 3.8)];
    const mean = (some: Card[]) => some.reduce((sum, { color }) => sum + color.r, 0) / some.length;
    expect(mean(high)).toBeGreaterThan(0.85);
    expect(mean(low)).toBeLessThan(0.65);
    for (const { tint, sway } of cards) {
      expect(tint).toBeCloseTo(1);
      expect(sway).toBeCloseTo(0.045);
    }
  });

  it("are lighter above and outside than below and inside, and as light as the crown on the whole", () => {
    const cards = cardsOf(grown(roundTree()));
    const mean = (some: Card[]) => some.reduce((sum, { tone }) => sum + tone, 0) / some.length;
    const [low, high] = [mean(cards.filter(({ at: { y } }) => y < 2.4)), mean(cards.filter(({ at: { y } }) => y > 3.6))];
    expect(high).toBeGreaterThan(low * 1.08);
    expect(low).toBeGreaterThan(0.75);
    expect(high).toBeLessThan(1.25);
    expect(mean(cards)).toBeCloseTo(1, 1);
  });

  it("lie along the lump of the crown they stand on", () => {
    const cards = cardsOf(grown(merge([crown(at(ball(1.3, 2), { p: [0, 3, 0] })), crown(at(ball(0.8, 2), { p: [1.6, 2.6, 0] }))])));
    const small = cards.filter(({ at: { x } }) => x > 1.5);
    expect(small.length).toBeGreaterThan(20);
    for (const card of small) {
      const own = card.at.clone().sub(new THREE.Vector3(1.6, 2.6, 0)).normalize();
      expect(card.flat.dot(own)).toBeGreaterThan(0.95);
    }
  });

  it("are small on a bush and large on a giant", () => {
    const size = (radius: number) => {
      const cards = cardsOf(grown(crown(ball(radius, 2))));
      return cards.reduce((sum, card) => sum + card.size, 0) / cards.length;
    };
    expect(size(0.6)).toBeLessThan(0.42);
    expect(size(1.5)).toBeGreaterThan(0.42);
    expect(size(1.5)).toBeLessThan(0.58);
    expect(size(5)).toBeGreaterThan(0.7);
    expect(size(9)).toBeLessThan(0.95);
  });
});

describe("the work of finding places for leaves", () => {
  it("is done in small turns, however large the model is that has a crown somewhere", () => {
    const house = merge([paint(at(ball(9, 24), { p: [0, 9, -30] }), "#c9b48a"), roundTree()]);
    let read = 0;
    const { made, position } = house.attributes;
    for (const attribute of [made, position]) {
      const plain = attribute.getX.bind(attribute);
      attribute.getX = (i) => {
        read++;
        return plain(i);
      };
    }
    const work = leavesOf(house);
    let turns = 0;
    for (let done = false; !done; turns++) {
      read = 0;
      done = work.next().done === true;
      expect(read).toBeLessThan(2500);
    }
    expect(turns).toBeGreaterThan(60);
  });

  it("asks of each place only what is near it, also in a maze of hundreds of hedges full of flowers", () => {
    const maze = LANDMARK_PIECES.maze();
    const asked = [vi.spyOn(THREE.Box3.prototype, "containsPoint"), vi.spyOn(THREE.Vector3.prototype, "distanceToSquared")];
    const most = [0, 0];
    const all = [0, 0];
    let leaves: Leaves | null = null;
    for (const work = leavesOf(maze); !leaves; ) {
      asked.forEach((spy) => spy.mockClear());
      const step = work.next();
      if (step.done) leaves = step.value;
      asked.forEach(({ mock }, i) => {
        most[i] = Math.max(most[i], mock.calls.length);
        all[i] += mock.calls.length;
      });
    }
    asked.forEach((spy) => spy.mockRestore());
    const many = leaves.cards.length / CARD_NUMBERS;
    expect(many).toBeGreaterThan(10_000);
    for (const calls of most) expect(calls).toBeLessThan(8000);
    // If each asked all there is, it would be 64,000 for every leaf.
    for (const calls of all) expect(calls / many).toBeLessThan(600);
  });

  it("does not look at what stands far from every crown", () => {
    const far = merge([roundTree(), paint(at(ball(1, 3), { p: [0, 3, 40] }), "#ff0000")]);
    expect(cardsOf(grown(far)).map(({ at: place }) => place.toArray())).toEqual(cardsOf(grown(roundTree())).map(({ at: place }) => place.toArray()));
  });
});

describe("the leaves of a clipped hedge", () => {
  const hedge = (long: number) => crown(at(box(long, 1.4, 0.9), { p: [0, 0.7, 0] }));

  it("are small, and lie close to it", () => {
    for (const card of cardsOf(grown(hedge(5)))) {
      expect(card.size).toBeLessThan(0.4);
      const out = Math.max(Math.abs(card.at.x) - 2.5, Math.abs(card.at.y - 0.7) - 0.7, Math.abs(card.at.z) - 0.45);
      expect(out).toBeLessThan(0.05);
    }
  });

  it("are dealt out to parts no longer than a tree is wide, each with a round about all its own", () => {
    const leaves = grown(hedge(30));
    expect(leaves.parts.length).toBeGreaterThan(3);
    for (const { x, y, z, radius, first, count } of leaves.parts) {
      expect(radius).toBeLessThan(6);
      for (let i = first; i < first + count; i++) {
        const n = leaves.cards.subarray(i * CARD_NUMBERS, i * CARD_NUMBERS + 4);
        expect(Math.hypot(n[0] - x, n[1] - y, n[2] - z)).toBeLessThanOrEqual(radius + 1e-4);
      }
    }
  });

  it("does not turn a round crown into one", () => {
    expect(cardsOf(grown(crown(ball(1.5, 2)))).some(({ size }) => size > 0.45)).toBe(true);
  });
});

describe("a model with a simpler shape for its shadow", () => {
  it("has no leaves on that shape, however it is kept from being seen", () => {
    const shape = () => crown(at(ball(1.3, 1), { p: [0, -9, 0] }));
    for (const tree of [withSimpleShadow(roundTree(), shape()), withShade(roundTree(), shape())]) {
      expect(cardsOf(grown(tree)).every(({ at: place }) => place.y > 0)).toBe(true);
      expect(grown(tree).parts).toHaveLength(1);
    }
  });
});
