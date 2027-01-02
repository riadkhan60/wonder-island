import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NpcId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { AIRFIELD_FACES } from "./airfieldFaces";

type Flyer = keyof typeof AIRFIELD_FACES;
const drawn = (who: Flyer) => renderToStaticMarkup(createElement(Fragment, null, AIRFIELD_FACES[who].art));
const { sugarglider, goose, macaw, stork, quokka, yak, rhino } = FRIENDS;

describe("the portraits of Skylark Airfield", () => {
  it("are of the seven friends who live there", () => {
    expect(Object.keys(AIRFIELD_FACES).sort()).toEqual(getWorld("airfield").npcs.map(({ id }) => id as NpcId).sort());
  });

  it("are painted in the colours of their models, each with what they wear", () => {
    const worn: Record<Flyer, readonly string[]> = {
      // As blue-grey as the early sky, with a dark stripe down her forehead and her red and white scarf.
      suki: [sugarglider.fur, sugarglider.face, sugarglider.stripe, sugarglider.earInside, sugarglider.scarf, sugarglider.scarfPale],
      // Her leather flying cap with its goggles, her orange beak, and the fleece at her neck.
      amelia: [goose.body, goose.leather, goose.glass, goose.beak, goose.fleece],
      // Red all over, with a big pale beak, his painter's beret and the brush behind his ear.
      marco: [macaw.body, macaw.face, macaw.beak, macaw.beret, macaw.brush, macaw.paint],
      // White, with his long red beak, his postman's cap and the strap of his bag.
      stefan: [stork.body, stork.beak, stork.cap, stork.capBand, stork.badge, stork.strap],
      // Brown and always smiling, in his teal waistcoat, with his camera round his neck.
      quinn: [quokka.fur, quokka.face, quokka.nose, quokka.vest, quokka.camera, quokka.glass, quokka.strap],
      // Shaggy and brown, with her big pale horns, and her headphones and microphone from the tower.
      yasmin: [yak.hair, yak.fringe, yak.face, yak.muzzle, yak.horn, yak.cup, yak.microphone],
      // Grey, with his tall horn, in his orange waistcoat with its bright bands.
      rufus: [rhino.skin, rhino.face, rhino.horn, rhino.earInside, rhino.vest, rhino.band],
    };
    for (const [who, colours] of Object.entries(worn)) {
      for (const colour of colours) expect(drawn(who as Flyer).toLowerCase(), `${who} ${colour}`).toContain(colour.toLowerCase());
    }
  });

  it("stand out from what is behind them", () => {
    // What is round Amelia's face is her flying cap; Stefan is white, and his cap does the rest.
    const heads: Record<Flyer, string> = { suki: sugarglider.fur, amelia: goose.leather, marco: macaw.body, stefan: stork.body, quinn: quokka.fur, yasmin: yak.hair, rufus: rhino.skin };
    for (const [who, head] of Object.entries(heads)) expect(apart(head, AIRFIELD_FACES[who as Flyer].backdrop), who).toBeGreaterThan(who === "stefan" ? 0.09 : 0.15);
  });

  it("have both their eyes, with a light in each", () => {
    for (const who of Object.keys(AIRFIELD_FACES) as Flyer[]) {
      expect([...drawn(who).matchAll(/fill="#3b2a33"/g)].length, who).toBe(2);
      expect([...drawn(who).matchAll(/fill="#fff"/g)].length, who).toBeGreaterThanOrEqual(2);
    }
  });
});
