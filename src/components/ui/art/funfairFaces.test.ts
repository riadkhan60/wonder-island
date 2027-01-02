import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NpcId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { FUNFAIR_FACES } from "./funfairFaces";

type Fair = keyof typeof FUNFAIR_FACES;
const drawn = (who: Fair) => renderToStaticMarkup(createElement(Fragment, null, FUNFAIR_FACES[who].art));

describe("the portraits of Lantern Fair", () => {
  it("are of the seven friends who live there", () => {
    expect(Object.keys(FUNFAIR_FACES).sort()).toEqual(getWorld("funfair").npcs.map(({ id }) => id as NpcId).sort());
  });

  it("are painted in the colours of their models, each with what they wear", () => {
    const { bat, pangolin, possum, kiwi, tapir, wombat, nightingale } = FRIENDS;
    const worn: Record<Fair, readonly string[]> = {
      // Violet, with pink in her big ears, her white collar and the little lantern on it.
      vera: [bat.fur, bat.face, bat.earInside, bat.fluff, bat.lamp],
      // His hood of scales, his long snout, and his checked scarf.
      paco: [pangolin.scale, pangolin.scaleDeep, pangolin.skin, pangolin.scarf, pangolin.scarfPale],
      // Grey, with a white face, dark round ears, a pink nose and her pink neckerchief.
      posy: [possum.fur, possum.face, possum.ear, possum.nose, possum.scarf],
      // Brown, with her long pale beak and her checked golfing cap.
      kiri: [kiwi.feather, kiwi.face, kiwi.beak, kiwi.cap, kiwi.capPale],
      // Dusky, with white rims to her ears, her short trunk, and the tulip behind one ear.
      tulip: [tapir.coat, tapir.face, tapir.earRim, tapir.nose, tapir.tulip, tapir.leaf],
      // Brown, with his big dark nose, his blue cap and his waistcoat with gold buttons.
      wallace: [wombat.fur, wombat.face, wombat.nose, wombat.cap, wombat.waistcoat, wombat.button],
      // Red-brown, with a cream breast, a small gold beak, and a red bow with a star on it.
      nina: [nightingale.feather, nightingale.breast, nightingale.beak, nightingale.ribbon, nightingale.star],
    };
    // In small letters, for a model may have a colour in capitals, which says that it is made of nothing in particular.
    for (const [who, colours] of Object.entries(worn)) {
      for (const colour of colours) expect(drawn(who as Fair).toLowerCase(), `${who} ${colour}`).toContain(colour.toLowerCase());
    }
  });

  it("stand out from what is behind them", () => {
    const { bat, pangolin, possum, kiwi, tapir, wombat, nightingale } = FRIENDS;
    const heads: Record<Fair, string> = { vera: bat.fur, paco: pangolin.scale, posy: possum.fur, kiri: kiwi.feather, tulip: tapir.coat, wallace: wombat.fur, nina: nightingale.feather };
    for (const [who, head] of Object.entries(heads)) expect(apart(head, FUNFAIR_FACES[who as Fair].backdrop), who).toBeGreaterThan(0.15);
  });

  it("have both their eyes, with a light in each", () => {
    for (const who of Object.keys(FUNFAIR_FACES) as Fair[]) {
      expect([...drawn(who).matchAll(/fill="#3b2a33"/g)].length, who).toBe(2);
      expect([...drawn(who).matchAll(/fill="#fff"/g)].length, who).toBeGreaterThanOrEqual(2);
    }
  });
});
