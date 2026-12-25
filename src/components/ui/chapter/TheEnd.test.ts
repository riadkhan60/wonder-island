/** The last card: the photograph with everybody in it, and all their names, island by island. */
import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EVERYBODY, EXTRAS, GUEST_WORLDS, HOSTS } from "@/game/chapter/cast";
import { LAMBS, nameWords } from "@/game/chapter/words";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { FamilyPhoto } from "../art/chapterArt";
import { Face } from "../art/Faces";
import { WorldSticker } from "../art/Stickers";
import { Portrait } from "./Portrait";
import { Credits, FAMILIES, TheEnd, afterTheEnd } from "./TheEnd";

const shown = vi.hoisted(() => ({ pictures: {} as Partial<Record<1 | 2, unknown>> }));
vi.mock("@/game/state/album", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/game/state/album")>();
  const getState = () => ({ ...real.useAlbum.getInitialState(), pictures: shown.pictures });
  return { ...real, useAlbum: Object.assign(<T>(pick: (state: ReturnType<typeof getState>) => T): T => pick(getState() as ReturnType<typeof getState>), real.useAlbum, { getState }) };
});
beforeEach(() => {
  shown.pictures = { 1: {}, 2: {} };
});

const card = () => renderToStaticMarkup(createElement(TheEnd));
const credits = (upTo = FAMILIES.length) => renderToStaticMarkup(createElement(Credits, { upTo }));
const plain = (html: string) => html.replace(/<[^>]*>/g, "|").replace(/\|+/g, "|").replace(/&#x27;/g, "'");

describe("the last card", () => {
  it("is called The End, thanks Milo, and leads on to where everybody plays", () => {
    const html = card();
    const title = /aria-labelledby="([^"]*)"/.exec(html)![1];
    expect(html).toMatch(new RegExp(`<h1 id="${title}"[^>]*>The End</h1>`));
    expect(plain(html)).toContain("|Thank you, Milo!|");
    const form = /<form[^>]*method="dialog".*<\/form>/.exec(html)![0];
    const [on, back] = form.match(/<button[^>]*>.*?<\/button>/g)!;
    expect(on).toContain('value="field"');
    expect(plain(on)).toContain("|Let's play!|");
    // Enter does it, too.
    expect(on).toContain("data-autofocus");
    // The cross only puts the card away: the party goes on.
    expect(back).toContain('aria-label="Back to the party"');
    expect(back).not.toContain("data-autofocus");
  });

  it("flies to the big field when that is chosen, and is only put away with the cross, with Esc or by a tap beside it", () => {
    const { takeOff, closeAlbum } = useGameStore.getState();
    const told: string[] = [];
    let flies = true;
    useGameStore.setState({ takeOff: (to) => (told.push(`to the ${to}`), flies), closeAlbum: () => void told.push("closed") });
    for (const choice of ["field", "ok", ""]) afterTheEnd(choice);
    expect(told).toEqual(["to the field", "closed", "closed"]);
    // If there is no flight, the card does not stay up with nobody to press it.
    flies = false;
    afterTheEnd("field");
    expect(told.slice(3)).toEqual(["to the field", "closed"]);
    useGameStore.setState({ takeOff, closeAlbum });
  });

  it("has the photograph on it with everybody in it, or a drawing of one if there is none to be had", () => {
    expect(card()).toMatch(/<canvas[^>]*role="img"[^>]*aria-label="[^"]*all of them[^"]*Milo[^"]*"/);
    shown.pictures = { 1: {} };
    const html = card();
    expect(html).not.toContain("<canvas");
    expect(html).toContain(renderToStaticMarkup(createElement(FamilyPhoto)));
  });
});

describe("the names at the end", () => {
  it("are everybody's, family by family, in the order in which Milo has met them", () => {
    expect(FAMILIES.map(({ world }) => world)).toEqual([...WORLD_IDS]);
    const named = new Map(FAMILIES.flatMap(({ world, who }) => who.map((one) => [one.id, world] as const)));
    for (const who of [...EVERYBODY, ...HOSTS]) expect(named.get(who.id), who.id).toBe(who.world);
    // Lola's six lambs, who are all called the same, are there once for all of them.
    expect(FAMILIES.find(({ world }) => world === "peaks")!.who.filter(({ name }) => /lamb/i.test(name)).map(({ name }) => name)).toEqual([LAMBS.name]);
    expect(named.size).toBe(EVERYBODY.length + HOSTS.length + 1);
    // And nobody is there twice.
    expect(FAMILIES.flatMap(({ who }) => who)).toHaveLength(named.size);
    expect(GUEST_WORLDS.every((world) => FAMILIES.some((family) => family.world === world))).toBe(true);
  });

  it("have a heading for every island, with its picture", () => {
    const html = credits();
    for (const world of WORLD_IDS) {
      expect(plain(html)).toContain(`|${getWorld(world).name}|`);
      expect(html).toContain(renderToStaticMarkup(createElement(WorldSticker, { world })));
    }
    expect(html.match(/<h2/g)).toHaveLength(WORLD_IDS.length);
  });

  it("each have the portrait beside them, and can be pressed to hear them say it", () => {
    const html = credits();
    const buttons = html.match(/<button[^>]*>.*?<\/button>/g)!;
    expect(buttons).toHaveLength(FAMILIES.reduce((sum, { who }) => sum + who.length, 0));
    for (const who of [...EVERYBODY, ...HOSTS]) {
      const own = buttons.filter((button) => plain(button) === `|${who.name}|` && button.includes(renderToStaticMarkup(createElement(Portrait, { who }))));
      expect(own.length, who.id).toBeGreaterThan(0);
    }
    for (const { who } of FAMILIES) for (const one of who) expect(one.line, one.id).toBe(one.name === LAMBS.name ? LAMBS.line : nameWords(one.id).line);
    expect(EXTRAS).toHaveLength(6);
  });

  it("tell the game who is pressed and what is to be read, so that their own voice is heard with it", () => {
    const read: unknown[] = [];
    const stop = gameEvents.on("name-read", (told) => read.push(told));
    /** Everything in a tree that can be pressed. */
    const pressed = (node: ReactNode): (() => void)[] => {
      if (Array.isArray(node)) return node.flatMap(pressed);
      if (!isValidElement<{ children?: ReactNode; onClick?: () => void }>(node)) return [];
      return [...(node.props.onClick ? [node.props.onClick] : []), ...pressed(node.props.children)];
    };
    const presses = pressed(Credits({ upTo: 2 }));
    const first = FAMILIES.slice(0, 2).flatMap(({ who }) => who);
    presses.forEach((press) => press());
    stop();
    expect(read).toEqual(first.map(({ who, line }) => ({ who: who.id, line })));
  });

  it("end with Milo himself", () => {
    expect(plain(credits())).toMatch(/\|and Milo!\|$/);
    expect(credits()).toContain(renderToStaticMarkup(createElement(Face, { who: "milo" })));
    expect(plain(credits(FAMILIES.length - 1))).not.toContain("Milo");
  });

  it("come a family at a time, so that the card is up at once on a slow phone", () => {
    expect(credits(2).match(/<h2/g)).toHaveLength(2);
    const names = card().match(/class="finale__one"/g)!.length;
    expect(names).toBeGreaterThan(8);
    expect(names).toBeLessThan(40);
  });
});
