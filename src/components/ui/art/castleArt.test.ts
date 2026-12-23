import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BADGE_ORDER, type BadgeId } from "@/game/logic/progression";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart, lightness } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { COATS } from "../../canvas/worlds/castle/palette";
import { Face } from "./Faces";
import { BadgeSticker, JobSticker, LittleSticker, PuzzleSticker, WorldSticker, worldTone } from "./Stickers";

const { dragon, lion, tiger, swan, peacock, wolf, panda, dragonet } = FRIENDS;
const drawn = (element: Parameters<typeof renderToStaticMarkup>[0]) => {
  const html = renderToStaticMarkup(element);
  return html.slice(html.indexOf(">", html.indexOf("<svg")) + 1, html.lastIndexOf("</svg>"));
};
const tone = (id: BadgeId) => /background-color:(#[0-9a-f]{6})/.exec(renderToStaticMarkup(createElement(BadgeSticker, { id })))?.[1] ?? "";
const STICKERS = BADGE_ORDER.slice(BADGE_ORDER.indexOf("castle-star"), BADGE_ORDER.indexOf("castle-star") + 12);

describe("the faces of Storybook Castle", () => {
  it("are painted in the colours of the models, each with what they wear", () => {
    const worn: Record<string, readonly string[]> = {
      // Rose, with gold horns, plum wings, and the blue ribbon her bubble ring hangs on.
      esme: [dragon.skin, dragon.horn, dragon.wing, dragon.wingSkin, dragon.ribbon, dragon.ring, dragon.nostril, dragon.cheek],
      // His mane, his green waistcoat and the rosette.
      leo: [lion.fur, lion.mane, lion.maneShade, lion.pale, lion.nose, lion.waistcoat, lion.rosette],
      // Stripes, a plum cap with a gold feather, and her sash.
      tabitha: [tiger.fur, tiger.stripe, tiger.pale, tiger.nose, tiger.cap, tiger.feather, tiger.sash],
      // White, with a water lily behind her ear and a blue ribbon.
      cordelia: [swan.body, swan.beak, swan.knob, swan.lily, swan.lilyHeart, swan.ribbon],
      // Blue, before the fan of his tail, with a rose bow and a quill.
      percy: [peacock.body, peacock.fan, peacock.eyeGold, peacock.eyeBlue, peacock.eyeInk, peacock.crestTip, peacock.beak, peacock.bow, peacock.quill],
      // Grey and pale, with half-moon glasses and a red scarf.
      walter: [wolf.fur, wolf.pale, wolf.earInside, wolf.nose, wolf.rims, wolf.scarf],
      // Black and white, with a gold apron and the pencil behind her ear.
      pandora: [panda.white, panda.black, panda.nose, panda.cheek, panda.apron, panda.pencil],
    };
    expect(getWorld("castle").npcs.map(({ id }) => id).sort()).toEqual(Object.keys(worn).sort());
    for (const [who, colours] of Object.entries(worn)) {
      const picture = drawn(createElement(Face, { who: who as keyof typeof worn & Parameters<typeof Face>[0]["who"] }));
      for (const colour of colours) expect(picture, `${who} ${colour}`).toContain(colour);
      expect(picture.length, `${who} is drawn once on every button and card`).toBeLessThan(5000);
    }
  });

  it("draws a little dragon in the dragonets' own colours", () => {
    const picture = drawn(createElement(LittleSticker, { kind: "dragonet" }));
    for (const colour of [dragonet.skin, dragonet.belly, dragonet.wing, dragonet.horn, dragonet.nostril]) expect(picture).toContain(colour);
  });
});

describe("the stickers of Storybook Castle", () => {
  it("are twelve, the last on the list of my world, on colours light enough for the pictures, no two that follow each other alike", () => {
    expect(STICKERS).toHaveLength(12);
    expect(STICKERS[11]).toBe("castle-tunes");
    for (const id of STICKERS) expect(lightness(tone(id)), id).toBeGreaterThan(0.85);
    STICKERS.slice(1).forEach((id, i) => expect(apart(tone(id), tone(STICKERS[i])), id).toBeGreaterThan(0.03));
    expect(tone("castle-champion")).toBe(worldTone("castle"));
  });

  it("puts the castle's ticket on a colour well apart from every other world's", () => {
    for (const world of WORLD_IDS) if (world !== "castle") expect(apart(worldTone("castle"), worldTone(world)), world).toBeGreaterThan(0.05);
  });

  it("shows what each thing is: the games' pictures on their own stickers, the job's on the job's", () => {
    const badge = (id: BadgeId) => drawn(createElement(BadgeSticker, { id }));
    const games = { "pony-star": "galloping", "royal-reader": "reading", "stone-speller": "spelling", "rhyme-maker": "rhyming", "story-weaver": "telling", "book-keeper": "shelving" } as const;
    for (const [id, game] of Object.entries(games)) expect(badge(id as BadgeId), id).toBe(drawn(createElement(PuzzleSticker, { id: game })));
    expect(Object.values(games).sort()).toEqual([...getWorld("castle").puzzles].sort());
    expect(badge("castle-windows")).toBe(drawn(createElement(JobSticker, { kind: "open" })));
    expect(badge("castle-champion")).toBe(drawn(createElement(WorldSticker, { world: "castle" })));
    // The gems' has the castle's own towers behind it, in their honey stone and plum, and the tunes' a cushion.
    for (const colour of ["#f0d3a0", "#7a4490"]) {
      expect(badge("castle-champion")).toContain(colour);
      expect(badge("castle-gems")).toContain(colour);
    }
    expect(badge("castle-tunes")).toContain("#d9508a");
    // Domino is on the race's, in her own coat.
    for (const colour of [COATS.domino.coat, COATS.domino.patch, COATS.domino.nose]) expect(badge("pony-star")).toContain(colour);
  });
});
