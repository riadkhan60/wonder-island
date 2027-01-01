/** What the water mirrors: the sky by its own sum, faintly under one's feet and well far off, and never so much that the water loses its colour. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { given, returned, worksOut } from "@/test/glsl";
import { SKY_SUM } from "../world/skySum";
import { WORLD_VIEWS } from "../worlds";
import { ISLAND_SUMS, MIRROR_SUMS, mirrorOn, mirrorsAt, STIRRED, tintOf } from "./mirror";
import { FADES } from "./mirrored/upsideDown";

describe("how much is seen in the water", () => {
  it("is about a tenth looking straight down and about a half looking along it", () => {
    expect(mirrorsAt(1)).toBeCloseTo(0.1, 2);
    expect(mirrorsAt(0)).toBeCloseTo(0.5, 1);
  });

  it("grows the flatter one looks, and is little where one looks down at Milo's feet", () => {
    for (let down = 1; down > 0; down -= 0.05) expect(mirrorsAt(down - 0.05)).toBeGreaterThan(mirrorsAt(down));
    // The camera stands 5.4 m above his feet and 8.7 m behind them.
    expect(mirrorsAt(5.4 / Math.hypot(5.4, 8.7))).toBeLessThan(0.25);
  });

  it("is worked out by the graphics card as it is here", () => {
    const card = worksOut(returned(MIRROR_SUMS, "mirrorsAt"), "down");
    for (const down of [0, 0.1, 0.3, 0.6, 1]) expect(card(down)).toBeCloseTo(mirrorsAt(down), 3);
  });
});

describe("the sky in the water", () => {
  it("is worked out by the words the sky itself is painted with", () => {
    expect(MIRROR_SUMS).toContain(SKY_SUM);
  });

  it("is looked for a little higher up than it would be: at the horizon it is pale, and would take the blue out of the water", () => {
    const height = (over: number) => worksOut(/skyAt\( normalize\( vec3\( over\.x, (.+), over\.z \) \) \)/.exec(mirrorOn(1))![1], "over")({ y: over });
    // From about 0.2 on nothing of the pale band is left (see the sum of the sky).
    expect(height(0)).toBeGreaterThan(0.18);
    expect(height(0)).toBeLessThan(0.3);
    expect(height(1)).toBeLessThanOrEqual(1);
    // A wave may lean so far that it would mirror what is under the water: it shows the sky as well.
    expect(height(-0.2)).toBeCloseTo(height(0.2), 9);
  });

  it("comes back in the colour of the water it lies on, as bright as before", () => {
    // The turquoise of the shallows, as strong as it can be: the red goes, and the brightest of the three stays.
    const tint = tintOf("#7fd8d0");
    const shallow = new THREE.Color("#7fd8d0");
    expect(Math.max(tint.r, tint.g, tint.b)).toBeCloseTo(1, 9);
    expect(tint.r).toBeLessThan(0.5);
    expect(tint.r).toBeGreaterThan(shallow.r / shallow.g - 1e-9);
    // Water without a colour takes none away.
    expect(tintOf("#ffffff").toArray()).toEqual([1, 1, 1]);
    expect(mirrorOn(1)).toMatch(/seen = skyAt\([^;]+\) \* uTint;/);
  });

  it("lies on the water like a film: the less is seen through it the more it mirrors, and neither gets brighter than it is", () => {
    const text = mirrorOn(1);
    const whole = worksOut(given(text, "whole"), "body", "mirrors");
    const color = worksOut(/\n\s+color = ([^;]+);/.exec(text)![1], "color", "body", "seen", "mirrors", "whole");
    for (const [body, mirrors] of [[0.6, 0.1], [0.6, 0.5], [0.93, 0.3], [1, 0.4]]) {
      // The picture then puts it over the ground like any see-through thing: colour times how much of it there is.
      const all = whole(body, mirrors);
      const onScreen = (water: number, seen: number, ground: number) => color(water, body, seen, mirrors, all) * all + ground * (1 - all);
      expect(all).toBeCloseTo(1 - (1 - body) * (1 - mirrors), 9);
      expect(onScreen(0.4, 0.9, 0.2)).toBeCloseTo(0.9 * mirrors + (1 - mirrors) * (0.4 * body + 0.2 * (1 - body)), 9);
    }
  });
});

describe("the island in the water", () => {
  const text = mirrorOn(2);
  const lens = { x: 0.6, y: FADES.to };
  /** Along the way one looks: the foot of a post in the water 10 m off, or a tree so many metres behind that. */
  const behind = (metres: number) => {
    const first = given(ISLAND_SUMS, "behind").replace("islandFar( onScreen( here ) )", "far");
    return worksOut(first, "far", "here", "ahead")(10 + metres, { z: -10 }, 1);
  };

  it("is told from the depths of its picture how far off it is", () => {
    const away = worksOut(returned(ISLAND_SUMS, "islandFar"), "uIslandLens", "texture2D", "uIslandDepth", "at");
    const eye = new THREE.PerspectiveCamera(50, 1.6, lens.x, lens.y);
    for (const metres of [1, 7, 30, 100]) {
      const depth = new THREE.Vector3(0, 0, -metres).applyMatrix4(eye.projectionMatrix).z * 0.5 + 0.5;
      expect(away(lens, (() => ({ r: depth })) as never, 0, 0)).toBeCloseTo(metres, 6);
    }
  });

  it("stands where the real one stands: what comes out of the water meets its picture there, however the ripples lean", () => {
    expect(behind(0)).toBe(0);
    expect(behind(3)).toBe(3);
    // Something before the water, such as Milo on the shore, is not behind it.
    expect(behind(-4)).toBe(0);
    // A far hill does not fly about because it is far.
    expect(behind(80)).toBeGreaterThan(5);
    expect(behind(80)).toBeLessThan(20);
  });

  it("is swayed by the ripples a little, and about three times as much up and down as sideways", () => {
    const bend = Number(/vec3 into = mix\( back, vec3\( over\.x, -over\.y, over\.z \), ([\d.]+) \);/.exec(text)![1]);
    const eye = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 900);
    eye.position.set(0, 5.4, 0);
    eye.lookAt(0, 0.5, -16);
    eye.updateMatrixWorld();
    /** Where on a screen of 1280 by 720 dots a tree 6 m behind the water is looked for, when the water leans so in this place. */
    const place = (x: number, z: number) => {
      const here = new THREE.Vector3(0, 0, -16);
      const back = here.clone().sub(eye.position).normalize();
      const over = back.clone().reflect(new THREE.Vector3(-x, 1, -z).normalize());
      const into = back.clone().lerp(new THREE.Vector3(over.x, -over.y, over.z), bend);
      const seen = here.addScaledVector(into, behind(6)).project(eye);
      return new THREE.Vector2(seen.x * 640, seen.y * 360);
    };
    const [still, sideways, along] = [place(0, 0), place(0.1, 0), place(0, 0.1)];
    expect(still.length()).toBeLessThan(400);
    const [across, up] = [Math.abs(sideways.x - still.x), Math.abs(along.y - still.y)];
    expect(up / across).toBeGreaterThan(2);
    expect(up / across).toBeLessThan(4.5);
    // So much that one sees it sway, and not so much that it falls to pieces.
    expect(up).toBeGreaterThan(2);
    expect(up).toBeLessThan(12);
  });

  it("is sharp where a thing stands in the water and soft further up, with nothing taken away or added", () => {
    const wide = worksOut(/vec2 off = vec2\( 0\.45, 1\.0 \) \* ([^;]+);/.exec(ISLAND_SUMS)![1], "behind");
    expect(wide(0) * 720).toBeLessThan(2);
    expect(wide(6) * 720).toBeGreaterThan(4);
    expect(wide(12) * 720).toBeLessThan(8);
    // Four places round the one that is looked for, evenly.
    const places = Array.from(ISLAND_SUMS.matchAll(/off \* vec2\( (-?[\d.]+), (-?[\d.]+) \)/g), ([, x, y]) => [Number(x), Number(y)]);
    expect(places).toHaveLength(4);
    for (const axis of [0, 1]) expect(places.reduce((sum, at) => sum + at[axis], 0)).toBeCloseTo(0, 9);
    expect(ISLAND_SUMS).toMatch(/\) \* 0\.25;/);
  });

  it("has one soft edge and not four hard ones behind one another, on every screen", () => {
    const wide = worksOut(/vec2 off = vec2\( 0\.45, 1\.0 \) \* ([^;]+);/.exec(ISLAND_SUMS)![1], "behind");
    const places = Array.from(ISLAND_SUMS.matchAll(/off \* vec2\( (-?[\d.]+), (-?[\d.]+) \)/g), ([, x, y]) => [Number(x), Number(y)]);
    const copy = worksOut(given(ISLAND_SUMS, "copy"), "log2", "float", "textureSize", "uIsland", "off");
    expect(ISLAND_SUMS.match(/textureLod\( uIsland, at \+ off \* vec2\( [^)]+ \), copy \)/g)).toHaveLength(4);
    /**
     * A picture so many dots across, of which the first ones up to an edge show something and the others nothing, as the
     * graphics chip reads it at a place from 0 to 1: from a copy of it that is so many times halved, or from the two next to
     * that, each time mixed from the two dots on both sides.
     */
    const read = (dots: number, edge: number, at: number, halved: number) => {
      const from = (times: number) => {
        const size = 2 ** times;
        const dot = (i: number) => Math.min(size, Math.max(0, edge - i * size)) / size;
        const x = (at * dots) / size - 0.5;
        return dot(Math.floor(x)) * (1 - (x - Math.floor(x))) + dot(Math.floor(x) + 1) * (x - Math.floor(x));
      };
      const low = Math.floor(halved);
      return from(low) * (1 - (halved - low)) + from(low + 1) * (halved - low);
    };
    for (const [across, down] of [[640, 360], [960, 540], [1280, 720]]) {
      for (const behind of [1, 3, 6, 12]) {
        const off = wide(behind);
        const halved = copy(Math.log2 as never, ((x: number) => x) as never, (() => ({ x: across, y: down })) as never, 0, { x: 0.45 * off, y: off });
        for (const [axis, dots] of [[0, across], [1, down]] as const) {
          for (let edge = 160; edge < 168; edge++) {
            // From one dot of the screen to the next, which is twice as fine as the picture.
            const seen = Array.from({ length: 160 }, (_, i) => places.reduce((sum, at) => sum + read(dots, edge, (edge - 40 + i / 2 + 0.25) / dots + at[axis] * off * [0.45, 1][axis], halved), 0) / 4);
            expect(seen[0]).toBeCloseTo(1, 9);
            expect(seen[159]).toBeCloseTo(0, 9);
            const falls = seen.slice(1).map((now, i) => seen[i] - now);
            const on = falls.filter((_, i) => seen[i] < 0.95 && seen[i + 1] > 0.05);
            const evenly = on.reduce((sum, fall) => sum + fall, 0) / on.length;
            const where = `${across} × ${down}, ${behind} m behind, along ${"xy"[axis]}`;
            expect(Math.min(...on), where).toBeGreaterThan(evenly * 0.3);
            expect(Math.max(...on), where).toBeLessThan(evenly * 1.7);
          }
        }
      }
    }
  });

  const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, part, i) => sum + part * b[i], 0);
  const grey = (color: readonly number[]) => (color[0] + color[1] + color[2]) / 3;
  /** How far the color of a thing is from that of the water, from 0 to 1. */
  const against = (thing: readonly number[], water: readonly number[]) => worksOut(given(text, "against"), "dot", "own", "wet")(dot as never, thing.map((part) => part - grey(thing)), water.map((part) => part - grey(water)));
  /** How plain a thing is in the water, looking down on it so steeply, if so much of it has taken on the color of the water. */
  const plain = (down: number, against: number, dyed = 0) =>
    worksOut(/mirrors = mix\( mirrors, (min\(.+\)), island\.a \);/.exec(text)![1], "mirrors", "against", "dyed")(mirrorsAt(down), against, dyed);
  /** The color of a thing as the water gives it back, before the two are mixed. */
  const [, red, green, blue, more] = /vec3 rich = max\( vec3\( 0\.0 \), mix\( vec3\( dot\( island\.rgb, vec3\( ([\d.]+), ([\d.]+), ([\d.]+) \) \) \), island\.rgb, ([\d.]+) \) \);/.exec(text)!.map(Number);
  const light = (color: readonly number[]) => color[0] * red + color[1] * green + color[2] * blue;
  const rich = (color: readonly number[]) => color.map((part) => Math.max(0, light(color) + (part - light(color)) * more));
  /** What one sees of a thing that is mirrored in water of a color, from its shore: the two together, as the graphics chip mixes them. */
  const inWater = (thing: readonly number[], water: readonly number[]) => {
    const island = { r: thing[0], g: thing[1], b: thing[2], a: 1 };
    const most = worksOut(given(text, "most"), "island")(island);
    const apart = against(rich(thing), water);
    const dyed = worksOut(given(text, "dyed"), "against", "dull", "rosy")(
      apart,
      worksOut(given(text, "dull"), "island", "most")(island, most),
      worksOut(given(text, "rosy"), "island", "most")(island, most),
    );
    const seen = rich(thing).map((part) => part * Number(/rich \* ([\d.]+) \*/.exec(text)![1]));
    const bright = worksOut(given(text, "bright"), "seen", "color")(seen, water);
    const takes = worksOut(/\n\s+seen = (mix\( seen, .+ \));/.exec(text)![1], "seen", "color", "bright", "island", "dyed");
    const share = plain(0.35, apart, dyed);
    return seen.map((part, i) => takes(part, water[i], bright, island, dyed) * share + water[i] * (1 - share));
  };
  /** How alike two colors are, however light or dark and strong or faint: 1 for the same, 0 for two that have nothing to do with each other, and −1 for opposite ones. */
  const alike = (one: readonly number[], other: readonly number[]) => {
    const [a, b] = [one, other].map((color) => color.map((part) => part - grey(color)));
    return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
  };
  /** How strong a color is, however light or dark. */
  const strong = (color: readonly number[]) => 1 - Math.min(...color) / Math.max(...color);
  const colorOf = (hex: string, lit = 1) => new THREE.Color(hex).multiplyScalar(lit).toArray();
  const WATERS = Object.entries(WORLD_VIEWS).flatMap(([id, { look }]) => [look.water.shallow, look.water.deep].map((hex) => ({ of: `${id}: ${hex}`, water: colorOf(hex) })));

  it("is plainer than the sky, the most where one looks along the water, and never the whole of what one sees", () => {
    for (const hue of [0, 0.5, 1]) {
      for (const down of [0, 0.1, 0.3, 0.6, 1]) expect(plain(down, hue)).toBeGreaterThan(mirrorsAt(down) * 1.4);
      expect(plain(0, hue)).toBeGreaterThan(plain(0.6, hue));
      expect(plain(0.6, hue)).toBeGreaterThan(plain(1, hue));
      expect(plain(0, hue)).toBeLessThan(0.8);
      expect(plain(1, hue)).toBeLessThan(0.36);
    }
  });

  it("is plainer the further its color is from that of the water, for half and half the two would make grey", () => {
    const water = new THREE.Color("#2f8fc4").toArray();
    const [leaf, stone] = [new THREE.Color("#3f9fd0"), new THREE.Color("#e0b878")].map((color) => against(color.toArray(), water));
    expect(leaf).toBeLessThan(0.1);
    expect(stone).toBeGreaterThan(0.85);
    // What has no color of its own lies between them.
    expect(against([0.5, 0.5, 0.5], water)).toBeCloseTo(0.5, 6);
    expect(plain(0.4, 1)).toBeGreaterThan(plain(0.4, 0) * 1.6);
    // What has taken on the color of the water is no further from it than what had it, and lies no thicker on it.
    expect(plain(0.4, 1, 0.85)).toBeLessThan(plain(0.4, 0) * 1.25);
  });

  it("never takes the water its color: a brown bank, sand, a golden wall and grey stone are seen in it as light and dark alone, or it would look like mud", () => {
    const dull = { bank: colorOf("#a98258", 0.9), sand: colorOf("#f1dfb2"), wall: colorOf("#e0b878", 0.8), stone: colorOf("#a8a49c"), planks: colorOf("#8d6f52", 0.5) };
    for (const { of, water } of WATERS) {
      for (const [what, color] of Object.entries(dull)) {
        const seen = inWater(color, water);
        expect(alike(seen, water), `${what} in ${of}`).toBeGreaterThan(0.95);
        expect(strong(seen), `${what} in ${of}`).toBeGreaterThan(strong(water) * 0.7);
      }
      // And one still sees that something stands there: a wall in the sun is lighter in the water than the shade under a jetty.
      expect(light(inWater(dull.sand, water)), of).toBeGreaterThan(light(inWater(dull.planks, water)) * 1.15);
    }
  });

  it("lets what has a rich color keep it: a golden star, a red pot, the trees of autumn, and the pink and purple ones", () => {
    const all = { star: colorOf("#ffcf33"), pot: colorOf("#c4603c"), orange: colorOf("#e8722c"), crimson: colorOf("#b8284a"), pink: colorOf("#e88fb0"), purple: colorOf("#7a4ab0") };
    for (const { of, water } of WATERS) {
      for (const [what, color] of Object.entries(all)) expect(alike(inWater(color, water), color), `${what} in ${of}`).toBeGreaterThan(0.6);
    }
  });

  it("has stronger colors than it has, a little deeper, and what is grey stays grey", () => {
    const stone = new THREE.Color("#e8c98f").toArray();
    const seen = rich(stone);
    expect(seen[0] / seen[2]).toBeGreaterThan((stone[0] / stone[2]) * 1.3);
    expect(light(seen)).toBeCloseTo(light(stone), 6);
    for (const part of rich([0.4, 0.4, 0.4])) expect(part).toBeCloseTo(0.4, 9);
    const bright = Number(/rich \* ([\d.]+) \*/.exec(text)![1]);
    expect(bright).toBeLessThan(1);
    expect(bright).toBeGreaterThan(0.85);
  });

  it("lies over the sky as far as it is there, and is not even looked for while it is not shown", () => {
    const open = text.indexOf("if ( uIslandShows > 0.0 ) {");
    const close = text.indexOf("\n    }", open);
    const inside = text.slice(open, close);
    expect(open).toBeGreaterThan(text.indexOf("mirrors = mirrorsAt("));
    expect(inside).toContain("islandAt(");
    expect(inside).toContain("* uIslandShows;");
    expect(inside).toContain("seen = seen * ( 1.0 - island.a ) + rich");
    // Without that part it is the water that mirrors only the sky.
    expect((text.slice(0, open) + text.slice(close + 6)).replace(/\s+/g, " ")).toBe(mirrorOn(1).replace(/\s+/g, " "));
    expect(mirrorOn(1)).not.toContain("island");
  });
});

describe("the water that mirrors without ripples", () => {
  it("is stirred a little all the same, or it would be glass", () => {
    const lean = /vec2 lean = vec2\( ([^;]+) \) \* ([0-9.]+);/.exec(STIRRED)!;
    expect(Number(lean[2])).toBeGreaterThan(0.01);
    expect(Number(lean[2])).toBeLessThan(0.08);
    // It moves by the game's own clock, slowly.
    expect(STIRRED).toContain("time");
    expect(STIRRED).not.toContain("uTime");
  });
});
