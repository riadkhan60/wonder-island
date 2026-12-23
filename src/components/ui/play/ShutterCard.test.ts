import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { shutterLine } from "@/game/logic/castleWords";
import { JOINED } from "@/game/logic/storyWords";
import { SHUTTERS } from "@/game/world/castle/layout";
import { getWorld } from "@/game/world/worlds";
import { ShutterView, windowOf } from "./ShutterCard";

const card = (id: string, open: boolean, speaks = true) => renderToStaticMarkup(createElement(ShutterView, { at: windowOf(id)!, open, speaks }));

describe("the words on the castle's shutters", () => {
  it("stand big on the screen by a sleeping window, a half on each leaf, and give nothing more away", () => {
    SHUTTERS.forEach(({ id }, i) => {
      const { left, right, whole } = JOINED[i];
      const html = card(id, false);
      expect(html, whole).toContain(`aria-label="${left} and ${right}"`);
      expect(html.match(/class="lettering"/g), whole).toHaveLength(2);
      expect(html, whole).not.toContain("<polygon");
      expect(html, whole).not.toContain(whole);
    });
  });

  it("are one word with its picture once they are open", () => {
    SHUTTERS.forEach(({ id }, i) => {
      const html = card(id, true);
      expect(html, id).toContain(`aria-label="${JOINED[i].whole}"`);
      expect(html.match(/class="lettering"/g), id).toHaveLength(1);
      expect(html, id).toContain("<polygon");
    });
  });

  it("are read out for who asks, wherever the game can speak", () => {
    expect(card(SHUTTERS[0].id, false)).toMatch(/<button[^>]*aria-label="Read it to me"/);
    expect(card(SHUTTERS[0].id, false, false)).not.toContain("<button");
    expect(shutterLine(SHUTTERS[0].id, false)).toBe("Rain. Bow.");
    expect(shutterLine(SHUTTERS[0].id, true)).toBe("Rain, bow. Rainbow!");
    // Whoever asks before they open hears only the two halves.
    for (const [i, { id }] of SHUTTERS.entries()) expect(shutterLine(id, false)!.toLowerCase(), id).not.toContain(JOINED[i].whole);
  });

  it("belong to the castle's windows and to no other world's jobs", () => {
    for (const world of ["forest", "garden"] as const) for (const spot of getWorld(world).job.spots) {
      expect(windowOf(spot.id), spot.id).toBeNull();
      expect(shutterLine(spot.id, true), spot.id).toBeNull();
    }
  });
});
