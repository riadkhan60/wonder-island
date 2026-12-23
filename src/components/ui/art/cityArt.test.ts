import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BADGE_ORDER } from "@/game/logic/progression";
import { CITY_GAMES, WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart, lightness } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { Face, type FaceId } from "./Faces";
import { BadgeSticker, JobSticker, LittleSticker, PuzzleSticker, worldTone, WorldSticker } from "./Stickers";

const html = {
  face: (who: FaceId) => renderToStaticMarkup(createElement(Face, { who })),
  badge: (id: (typeof BADGE_ORDER)[number]) => renderToStaticMarkup(createElement(BadgeSticker, { id })),
  game: (id: Parameters<typeof PuzzleSticker>[0]["id"]) => renderToStaticMarkup(createElement(PuzzleSticker, { id })),
};
const tone = (picture: string) => /background-color:(#[0-9a-f]{6})/.exec(picture)?.[1] ?? "";
/** Every colour that something is painted in. */
const paints = (picture: string) => new Set(Array.from(picture.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6}|#[0-9a-f]{3})"/g), (match) => match[1]));

const { koala, lynx, crow, gorilla, gecko, lemur, platypus, joey } = FRIENDS;

describe("the faces of Cogwheel City", () => {
  it("are painted in the colours of the models, each with what they wear and work with", () => {
    const worn: Record<string, readonly string[]> = {
      // Silver fur, her great dark nose, her apron and the sprig of gum leaves.
      kora: [koala.fur, koala.earInside, koala.nose, koala.apron, koala.leaf],
      // Tawny and spotted, dark tufts, a white ruff, copper goggles and a blue scarf.
      jett: [lynx.fur, lynx.spot, lynx.tuft, lynx.ruff, lynx.rim, lynx.lens, lynx.scarf],
      // Violet feathers, a pale ring round each eye, a strong grey beak and a yellow kerchief.
      ada: [crow.body, crow.eyeRing, crow.beak, crow.kerchief],
      // Slate fur, a soft brow, a green apron with a brass cog.
      gordon: [gorilla.fur, gorilla.skin, gorilla.brow, gorilla.apron, gorilla.cog],
      // Blue with orange spots, and lamps in five colours round the neck.
      greta: [gecko.skin, gecko.spot, gecko.eyeRing, gecko.lampA, gecko.lampB, gecko.lampC, gecko.lampD, gecko.lampE],
      // A white face with dark patches and amber eyes, a ringed tail, a cape and a mirror.
      iris: [lemur.fur, lemur.face, lemur.mask, lemur.amber, lemur.ringDark, lemur.ringPale, lemur.cape, lemur.frame, lemur.mirror],
      // Chestnut, a broad blue bill, a cap in four colours with a propeller, and a bow tie.
      pascal: [platypus.fur, platypus.bill, platypus.capA, platypus.capB, platypus.capC, platypus.capD, platypus.propeller, platypus.tie],
    };
    expect(Object.keys(worn).sort()).toEqual(getWorld("city").npcs.map(({ id }) => id).sort());
    for (const [who, colours] of Object.entries(worn)) {
      const used = paints(html.face(who as FaceId));
      expect(colours.filter((colour) => !used.has(colour)), who).toEqual([]);
    }
  });

  it("show a joey in the silver of its mum, with the red neckerchief it is found by", () => {
    const used = paints(renderToStaticMarkup(createElement(LittleSticker, { kind: "joey" })));
    for (const colour of [joey.fur, joey.earInside, joey.nose, joey.scarf]) expect(used).toContain(colour);
  });
});

describe("the stickers of Cogwheel City", () => {
  const own = BADGE_ORDER.slice(BADGE_ORDER.indexOf("city-star"), BADGE_ORDER.indexOf("city-tunes") + 1);

  it("are twelve, each on a colour light enough for its picture to show, with no two side by side alike", () => {
    expect(own).toHaveLength(12);
    const tones = own.map((id) => tone(html.badge(id)));
    for (const colour of tones) expect(lightness(colour)).toBeGreaterThan(0.85);
    tones.slice(1).forEach((colour, i) => expect(apart(colour, tones[i]), own[i + 1]).toBeGreaterThan(0.02));
  });

  it("have the picture of its game for whoever has won it, and the city's own for the champion of it all", () => {
    const inside = (picture: string) => picture.slice(picture.indexOf(">", picture.indexOf("<svg")) + 1, picture.lastIndexOf("</svg>"));
    const badges = { hovering: "canal-hopper", coding: "robot-guide", gearing: "gear-master", wiring: "lamp-lighter", beaming: "beam-bouncer", sifting: "rule-finder" } as const;
    expect(Object.keys(badges).sort()).toEqual([...CITY_GAMES].sort());
    for (const id of CITY_GAMES) expect(inside(html.badge(badges[id])), id).toBe(inside(html.game(id)));
    expect(inside(html.badge("city-champion"))).toBe(inside(renderToStaticMarkup(createElement(WorldSticker, { world: "city" }))));
    expect(inside(html.badge("city-robots"))).toBe(inside(renderToStaticMarkup(createElement(JobSticker, { kind: "wind" }))));
  });

  it("have the city's ticket on a colour well apart from every other world's", () => {
    expect(lightness(worldTone("city"))).toBeGreaterThan(0.85);
    for (const world of WORLD_IDS) if (world !== "city") expect(apart(worldTone("city"), worldTone(world)), world).toBeGreaterThan(0.05);
    expect(tone(html.badge("city-champion"))).toBe(worldTone("city"));
  });
});
