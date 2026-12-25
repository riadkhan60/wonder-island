import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS } from "@/game/chapter/cast";
import { apart, lightness } from "@/test/colours";
import { COATS } from "../../canvas/worlds/castle/palette";
import { JACKRABBIT, KARTS, MEERKAT, TORTOISE } from "../../canvas/worlds/canyon/palette";
import { DRAGONFLY, FLYERS } from "../../canvas/worlds/garden/palette";
import { LAMB, LAMB_BELLS, MARMOT, RACERS, SLED_TRIM } from "../../canvas/worlds/peaks/palette";
import { GUEST_FACES, type GuestId } from "./guestFaces";

const IDS = Object.keys(GUEST_FACES) as GuestId[];
const drawn = (who: GuestId) => renderToStaticMarkup(createElement(Fragment, null, GUEST_FACES[who].art));
const GUESTS = EVERYBODY.filter(({ kind }) => kind === "guest");

describe("the portraits of those who live on an island and have no game of their own there", () => {
  it("are of every one of them, and of Lola's lambs", () => {
    const lambs = new Set(EXTRAS.map(({ id }) => id.replace(/-\d$/, "")));
    expect([...IDS].sort()).toEqual([...GUESTS.map(({ id }) => id), ...lambs].sort());
  });

  it("are painted in the colours of their models, each with what they wear", () => {
    const marmot = [MARMOT.fur, MARMOT.muzzle, MARMOT.nose, MARMOT.teeth, SLED_TRIM.bobble];
    const worn: Partial<Record<GuestId, readonly string[]>> = {
      // Golden brown, with two front teeth, in a bobble hat of the color of the sled.
      barley: [...marmot, RACERS.barley.color],
      bramble: [...marmot, RACERS.bramble.color],
      clover: [...marmot, RACERS.clover.color],
      // In their racing helmets: long ears with black tips; dark patches round the eyes; a shell in plates.
      skip: [JACKRABBIT.fur, JACKRABBIT.belly, JACKRABBIT.earTip, JACKRABBIT.earInside, KARTS.skip.color],
      pepper: [MEERKAT.fur, MEERKAT.belly, MEERKAT.patch, KARTS.pepper.color],
      monty: [TORTOISE.skin, TORTOISE.shell, TORTOISE.shellDark, KARTS.monty.color],
      "lamb-blue": [LAMB.wool, LAMB.face, LAMB_BELLS.blue.bell],
      "lamb-yellow": [LAMB.wool, LAMB.face, LAMB_BELLS.yellow.bell],
    };
    for (const [id, color] of Object.entries(FLYERS)) worn[id as GuestId] = [color, DRAGONFLY.wing, DRAGONFLY.ring];
    // Every pony in the colors of her own coat, with the bridle that goes with her saddle cloth.
    for (const [id, { coat, mane, nose, cloth, ...more }] of Object.entries(COATS)) worn[`pony-${id}` as GuestId] = [coat, mane, nose, cloth, ...("patch" in more ? [more.patch] : [])];
    const missing = Object.entries(worn).flatMap(([who, colours]) => colours.filter((colour) => !drawn(who as GuestId).includes(colour)).map((colour) => `${who} ${colour}`));
    expect(missing).toEqual([]);
    // The two at the levers look like Freddie, whose cousins they are.
    expect(IDS.filter((id) => !(id in worn))).toEqual(["tansy", "teasel"]);
    expect(drawn("tansy")).toBe(drawn("teasel"));
  });

  it("are each on a pale color of their own on their island", () => {
    for (const id of IDS) expect(lightness(GUEST_FACES[id].backdrop), id).toBeGreaterThan(0.85);
    for (const world of new Set(GUESTS.map((who) => who.world))) {
      const backs = GUESTS.filter((who) => who.world === world).map(({ id }) => GUEST_FACES[id as GuestId].backdrop);
      expect(new Set(backs).size, world).toBe(backs.length);
    }
  });

  it("stand out from what is behind them", () => {
    const heads: Record<string, string> = { barley: MARMOT.fur, bramble: MARMOT.fur, clover: MARMOT.fur, skip: JACKRABBIT.fur, pepper: MEERKAT.fur, monty: TORTOISE.skin };
    for (const [id, color] of Object.entries(FLYERS)) heads[id] = color;
    for (const [id, { coat }] of Object.entries(COATS)) heads[`pony-${id}`] = coat;
    // Domino is as white as a sheet of paper, but for her patches and her mane.
    const pale = Object.entries(heads).filter(([id, head]) => apart(head, GUEST_FACES[id as GuestId].backdrop) < 0.12);
    expect(pale.map(([id]) => id)).toEqual(["pony-domino"]);
  });

  it("have both their eyes, with a light in each", () => {
    for (const id of IDS) {
      expect([...drawn(id).matchAll(/fill="#3b2a33"/g)].length, id).toBe(2);
      expect([...drawn(id).matchAll(/fill="#fff"/g)].length, id).toBeGreaterThanOrEqual(2);
    }
  });
});
