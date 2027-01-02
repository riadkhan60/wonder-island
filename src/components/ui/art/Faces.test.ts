import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { lightness } from "@/test/colours";
import { FRIENDS } from "../../canvas/lib/palette";
import { Face, type FaceId } from "./Faces";
import { GUEST_FACES, type GuestId } from "./guestFaces";

const face = (who: FaceId) => renderToStaticMarkup(createElement(Face, { who }));

/** What is drawn inside a portrait's frame: nothing at all for a face that was never drawn. */
function drawn(html: string): string {
  const start = html.indexOf(">", html.indexOf("<svg")) + 1;
  return html.slice(start, html.lastIndexOf("</svg>"));
}

/** The colour behind a portrait. */
function backdrop(html: string): string {
  return /background-color:(#[0-9a-f]{6})/.exec(html)?.[1] ?? "";
}

describe("the portraits", () => {
  it("has a face for Milo", () => {
    expect(drawn(face("milo"))).not.toBe("");
  });

  it("has a face of their own for every friend on the island", () => {
    const faces = new Map<string, string>();
    for (const world of WORLD_IDS) {
      for (const { id } of getWorld(world).npcs) {
        const picture = drawn(face(id));
        expect(picture, id).not.toBe("");
        expect(faces.get(picture), `${id} has the face of another friend`).toBeUndefined();
        faces.set(picture, id);
      }
    }
  });

  it("has those too who live on an island and are not one of its friends", () => {
    const guests = Object.keys(GUEST_FACES) as GuestId[];
    expect(guests.length).toBeGreaterThan(20);
    for (const id of guests) {
      expect(drawn(face(id)), id).toBe(renderToStaticMarkup(createElement(Fragment, null, GUEST_FACES[id].art)));
      expect(backdrop(face(id)), id).toBe(GUEST_FACES[id].backdrop);
    }
  });

  it("sets the friends of one world each on a pale colour of their own, so they are told apart at a glance", () => {
    for (const world of WORLD_IDS) {
      const backs = getWorld(world).npcs.map(({ id }) => backdrop(face(id)));
      for (const colour of backs) expect(lightness(colour), `${world} ${colour}`).toBeGreaterThan(0.85);
      expect(new Set(backs).size, world).toBe(backs.length);
    }
  });

  it("paints the seven friends of Builder's Town in the colours of their models, each with what they wear", () => {
    expect(getWorld("town").npcs.map(({ id }) => id)).toEqual(["bea", "digby", "nell", "hazel", "mabel", "sprout", "wilf"]);
    const worn: Record<string, readonly string[]> = {
      // Brown fur, her two front teeth and her yellow hard hat.
      bea: [FRIENDS.beaver.fur, FRIENDS.beaver.teeth, FRIENDS.beaver.hat],
      // His grey coat, his white face with its dark stripes, and his orange ear defenders.
      digby: [FRIENDS.badger.coat, FRIENDS.badger.blaze, FRIENDS.badger.stripe, FRIENDS.badger.muff],
      // White feathers, her long orange beak and her blue crane driver's cap.
      nell: [FRIENDS.pelican.body, FRIENDS.pelican.beak, FRIENDS.pelican.cap],
      // Her dark back, white face, red crest, and the yellow pencil behind it.
      hazel: [FRIENDS.woodpecker.back, FRIENDS.woodpecker.chest, FRIENDS.woodpecker.crest, FRIENDS.woodpecker.pencil],
      // Pink, with her round snout and her high-vis vest.
      mabel: [FRIENDS.pig.skin, FRIENDS.pig.snout, FRIENDS.pig.vest],
      // Golden, with pale puffed-out cheeks, and his hammer.
      sprout: [FRIENDS.hamster.fur, FRIENDS.hamster.face, FRIENDS.hamster.hammer],
      // Grey-violet, with his pink nose, his round gold glasses and his head torch.
      wilf: [FRIENDS.mole.fur, FRIENDS.mole.nose, FRIENDS.mole.rims, FRIENDS.mole.torch],
    };
    for (const [who, colours] of Object.entries(worn)) {
      const picture = drawn(face(who as FaceId));
      for (const colour of colours) expect(picture.toLowerCase(), `${who} ${colour}`).toContain(colour.toLowerCase());
    }
  });
});
