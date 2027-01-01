/** Small waves on the light of the water: real sizes, two ways to go, calm far off, and nothing on it that flashes. */
import { beforeAll, describe, expect, it } from "vitest";
import { given, returned, worksOut } from "@/test/glsl";
import { SUN } from "@/game/world/light";
import { finish } from "../lib/background";
import { CHANNELS, rippleSteps, SIZE } from "./rippleMap";
import { calmAt, CALM, LAYERS, RIPPLE_SUMS, ripplesOn, SHARES, sparkleAt, SPARKLES, STEEP, SUN_PATH } from "./ripples";

/** How tall Milo is. */
const MILO = 1.7;
const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe("the layers of the ripples", () => {
  it("are as wide as they were asked for: one about ten times as long as Milo, one about three times", () => {
    expect(LAYERS[0].size / MILO).toBeCloseTo(10, 0);
    expect(LAYERS[1].size / MILO).toBeCloseTo(3, 0);
  });

  it("lie different ways and go different ways, so that the water never slides along as one picture", () => {
    LAYERS.forEach((one, i) =>
      LAYERS.slice(i + 1).forEach((other) => {
        expect(turnBetween(one.turned, other.turned)).toBeGreaterThan(0.6);
        expect(turnBetween(one.way, other.way)).toBeGreaterThan(1.2);
      }),
    );
  });

  it("go slowly, as water does on a calm day", () => {
    for (const { pace } of LAYERS) {
      expect(pace).toBeGreaterThan(0.2);
      expect(pace).toBeLessThan(0.6);
    }
  });

  it("do not come round to the same picture within any stretch of water that is seen at once", () => {
    // Where the small one fits into the big one a whole number of times, the two would repeat together.
    const fits = LAYERS[0].size / LAYERS[1].size;
    expect(Math.abs(fits - Math.round(fits))).toBeGreaterThan(0.1);
  });
});

describe("how much is seen of them", () => {
  let steepness: number[];
  beforeAll(() => {
    const map = finish(rippleSteps());
    const at = (i: number, channel: number) => map[i * 4 + channel] / 127.5 - 1;
    // The two layers have nothing to do with each other, so any two places in the map may lie on top of each other.
    steepness = Array.from({ length: 5000 }, (_, n) => {
      const [i, j] = [(n * 7919) % (SIZE * SIZE), (n * 104729 + 12345) % (SIZE * SIZE)];
      const lean = (channel: number) => at(i, channel) * SHARES.big + at(j, channel) * SHARES.small;
      return STEEP * Math.hypot(lean(CHANNELS.slopeX), lean(CHANNELS.slopeZ));
    }).sort((a, b) => a - b);
  });

  it("is a gentle swell: hardly anywhere steeper than about 0.4, and never flat", () => {
    expect(steepness[Math.floor(steepness.length * 0.95)]).toBeLessThan(0.42);
    expect(steepness[steepness.length - 1]).toBeLessThan(0.7);
    expect(steepness[Math.floor(steepness.length * 0.5)]).toBeGreaterThan(0.1);
  });

  it("goes down to about a third far off, where they would only shimmer", () => {
    expect(calmAt(0)).toBe(1);
    expect(calmAt(CALM.from)).toBe(1);
    expect(calmAt(CALM.to)).toBeCloseTo(0.3, 6);
    expect(calmAt(700)).toBeCloseTo(0.3, 6);
    const card = worksOut(returned(RIPPLE_SUMS, "calmAt"), "far");
    for (const far of [3, 25, 60, 90, 300]) expect(card(far)).toBeCloseTo(calmAt(far), 3);
  });

  it("loses the small waves first, and none of the big ones before all of them grow calm", () => {
    const lean = worksOut(given(ripplesOn(1), "lean"), "big", "small", "far");
    expect(lean({ xy: 0 }, { xy: 1 }, 5)).toBeCloseTo(SHARES.small, 4);
    expect(lean({ xy: 0 }, { xy: 1 }, 60)).toBeLessThan(SHARES.small * 0.2);
    for (const far of [5, 60, CALM.to]) expect(lean({ xy: 1 }, { xy: 0 }, far)).toBeCloseTo(SHARES.big, 4);
    // The third kind of a big screen goes later than the small ones, and less far down.
    const more = worksOut(/ lean = (lean [^;]+);/.exec(ripplesOn(2))![1], "lean", "middle", "far");
    const middle = (far: number) => more(0, { xy: 1 }, far) / more(0, { xy: 1 }, 5);
    expect(middle(20)).toBeCloseTo(1, 6);
    expect(middle(100)).toBeGreaterThan(0.25);
    expect(middle(100)).toBeLessThan(0.6);
  });
});

describe("the sea from high up in the sky", () => {
  it("has nearly nothing left of the big ones, which would lie side by side in slanting rows there like the pattern of a wallpaper", () => {
    const lean = worksOut(given(ripplesOn(1), "lean"), "big", "small", "far");
    const swell = (far: number) => (lean({ xy: 1 }, { xy: 0 }, far) / SHARES.big) * calmAt(far);
    // So high stands the eye for the picture of flowers in Friendship Field: 210 metres.
    expect(swell(210)).toBeLessThan(0.1);
    expect(swell(210)).toBeGreaterThan(0.03);
    for (let far = 0; far < 300; far += 5) expect(swell(far + 5), `${far}`).toBeLessThanOrEqual(swell(far));
  });
});

describe("the sparkles where the sun mirrors", () => {
  it("take longer than a second to come and longer than a second to go, each at a time of its own", () => {
    for (const luck of [0, 0.3, 0.7, 1]) {
      const light = (time: number) => sparkleAt(time, luck, 0.4);
      let [from, lit] = [NaN, 0];
      for (let time = 0; time < 40; time += 0.01) {
        const now = light(time);
        // It never gets brighter or darker by more than so much within a tenth of a second.
        expect(Math.abs(light(time + 0.1) - now)).toBeLessThan(0.14);
        if (now > 0.02 && light(time - 0.01) <= 0.02) from = time;
        if (now <= 0.02 && light(time - 0.01) > 0.02 && from > 0) {
          expect(time - from).toBeGreaterThan(2);
          lit++;
        }
      }
      expect(lit).toBeGreaterThan(3);
    }
  });

  it("are few", () => {
    // Even if all of them shone at once there would be no more than one in every ten square metres.
    expect(SPARKLES.share / SPARKLES.apart ** 2).toBeLessThan(0.1);
  });

  it("are fewer still far off, where one sees so much more of the water at once", () => {
    const lives = worksOut(given(RIPPLE_SUMS, "lives"), "luck", "far");
    const share = (far: number) => Array.from({ length: 1000 }, (_, i) => lives({ y: i / 1000 }, far)).filter((left) => left > 0).length / 1000;
    expect(share(5)).toBeCloseTo(SPARKLES.share, 2);
    expect(share(45)).toBeLessThan(SPARKLES.share * 0.3);
    expect(share(45)).toBeGreaterThan(0);
  });

  it("go softly too when the eye moves away from them", () => {
    const bright = worksOut(returned(RIPPLE_SUMS, "sparkleAt"), "star", "light", "lives", "far");
    expect(bright(1, 1, 0.2, 10)).toBeCloseTo(1, 6);
    expect(bright(1, 1, 0.001, 10)).toBeLessThan(0.05);
  });

  it("are worked out by the graphics card as they are here", () => {
    const card = worksOut(given(RIPPLE_SUMS, "light"), "time", "luck");
    for (const [time, luck, begins] of [[3, 0.2, 0.9], [7.5, 0.8, 0.1], [11, 0.5, 0.5]]) {
      expect(card(time, { x: begins, z: luck })).toBeCloseTo(sparkleAt(time, luck, begins), 3);
    }
  });
});

describe("the path of the sun on the water", () => {
  /** What becomes of one of the three colours of the water under it: it is laid on in steps. */
  const steps = Array.from(SUN_PATH.matchAll(/color = (mix\( color, [^;]+uRippling \));/g), (match) => match[1]).filter((step) => step.includes("sunny"));
  const under = (water: number, shallow: number, foam: number, sunny: number) =>
    steps.reduce((colour, step) => worksOut(step, "color", "uShallow", "uFoam", "sunny", "uRippling")(colour, shallow, foam, sunny, 1), water);

  it("glows in the bright colour of the shallows, for white alone over blue would look lilac", () => {
    // Red and green of a blue sea, of its turquoise shallows and of its foam.
    const more = (sunny: number) => [under(0.02, 0.18, 1, sunny) - 0.02, under(0.24, 0.64, 1, sunny) - 0.24];
    for (const sunny of [0.75, 0.85, 0.92]) {
      const [red, green] = more(sunny);
      expect(green).toBeGreaterThan(0.01);
      expect(red).toBeLessThan(green * 0.6);
    }
  });

  it("is white only in its middle, and never a hard white spot", () => {
    const white = (sunny: number) => under(0, 0, 1, sunny);
    expect(white(1)).toBeGreaterThan(0.25);
    expect(white(1)).toBeLessThan(0.5);
    expect(white(0.9)).toBeLessThan(0.02);
  });
});

describe("the words for the graphics card", () => {
  it("know the sun of the game", () => {
    const long = Math.hypot(SUN.x, SUN.y, SUN.z);
    const [x, y, z] = /TO_SUN = vec3\( (\S+), (\S+), (\S+) \)/.exec(RIPPLE_SUMS)!.slice(1).map(Number);
    expect(x).toBeCloseTo(SUN.x / long, 3);
    expect(y).toBeCloseTo(SUN.y / long, 3);
    expect(z).toBeCloseTo(SUN.z / long, 3);
  });

  it("turn a slope back from the way its layer lies to the way the world does", () => {
    // Along the way a layer lies its own x runs: a slope along it has to come out along it.
    const slope = /return vec3\( ([^,]+), ([^,]+), read\.z \);/.exec(RIPPLE_SUMS)!;
    for (const turned of [0, 0.7, 2.2, 4.1]) {
      const turn = { x: Math.cos(turned), y: Math.sin(turned) };
      const along = slope.slice(1).map((sum) => worksOut(sum, "lean", "turn")({ x: 1, y: 0 }, turn));
      expect(along[0]).toBeCloseTo(turn.x, 9);
      expect(along[1]).toBeCloseTo(turn.y, 9);
      const across = slope.slice(1).map((sum) => worksOut(sum, "lean", "turn")({ x: 0, y: 1 }, turn));
      expect(across[0]).toBeCloseTo(-turn.y, 9);
      expect(across[1]).toBeCloseTo(turn.x, 9);
    }
  });

  it("read the map twice for a phone, and no more than four times for a big screen", () => {
    const readings = (strength: 1 | 2) => ripplesOn(strength).split("rippleOf(").length - 1;
    expect(readings(1)).toBe(2);
    expect(readings(2)).toBeGreaterThan(2);
    expect(readings(2)).toBeLessThanOrEqual(4);
    expect(RIPPLE_SUMS.split("texture2D(")).toHaveLength(2);
  });

  it("let everything about the ripples rise together once their map is there", () => {
    for (const strength of [1, 2] as const) {
      const text = ripplesOn(strength) + SUN_PATH;
      // Still water before that: no slope, no net of light, no path of the sun and no sparkles.
      expect(given(text, "calm")).toMatch(/^uRippling \* /);
      expect(text.match(/uRippling/g)!.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("go by the time that stands still when the game does, and by no other", () => {
    for (const text of [RIPPLE_SUMS, ripplesOn(1), ripplesOn(2), SUN_PATH]) expect(text).not.toContain("uTime");
  });
});
