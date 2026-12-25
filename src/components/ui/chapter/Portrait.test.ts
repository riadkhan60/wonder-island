/** The little round pictures of all who are at the party: on the name plate, and beside the names at the end. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EVERYBODY, EXTRAS, HOSTS, passenger, type Passenger } from "@/game/chapter/cast";
import { getWorld } from "@/game/world/worlds";
import { Face, type FaceId } from "../art/Faces";
import { LittleSticker, worldTone } from "../art/Stickers";
import { Portrait } from "./Portrait";

const ALL = [...EVERYBODY, ...HOSTS, ...EXTRAS];
const portrait = (who: Passenger) => renderToStaticMarkup(createElement(Portrait, { who }));
/** What is drawn inside a picture's frame. */
const drawn = (html: string) => /<svg[^>]*>(.*)<\/svg>/.exec(html)?.[1] ?? "";

describe("the portraits at the party", () => {
  it("are of every one of them, round and not read out, since the name is always written beside them", () => {
    expect(ALL).toHaveLength(218);
    for (const who of ALL) {
      const html = portrait(who);
      expect(drawn(html).length, who.id).toBeGreaterThan(80);
      expect(html, who.id).toMatch(/^<span class="face[^"]*"[^>]* aria-hidden="true"/);
    }
  });

  it("are the faces of the friends, and of those who only live on an island", () => {
    for (const who of ALL.filter(({ kind }) => kind !== "little" ).filter((one) => !EXTRAS.includes(one))) {
      expect(portrait(who), who.id).toBe(renderToStaticMarkup(createElement(Face, { who: who.id as FaceId })));
    }
    // Lola's lambs are three with a blue bell and three with a yellow one.
    const lambs = EXTRAS.map((who) => drawn(portrait(who)));
    expect(new Set(lambs).size).toBe(2);
    expect(lambs[0]).toBe(lambs[2]);
    expect(lambs[0]).not.toBe(lambs[3]);
  });

  it("show the little ones as they are drawn everywhere, on the color of their island", () => {
    for (const who of ALL.filter(({ kind }) => kind === "little")) {
      const html = portrait(who);
      expect(drawn(html), who.id).toBe(drawn(renderToStaticMarkup(createElement(LittleSticker, { kind: getWorld(who.world).mission.kind }))));
      expect(html, who.id).toContain(`background-color:${worldTone(who.world)}`);
    }
  });

  it("take a class of their own for the place they stand in", () => {
    for (const id of ["olive", "barley", getWorld("snow").mission.littleOnes[0].id]) {
      expect(renderToStaticMarkup(createElement(Portrait, { who: passenger(id), className: "somewhere" })), id).toMatch(/^<span class="face somewhere"/);
    }
  });
});
