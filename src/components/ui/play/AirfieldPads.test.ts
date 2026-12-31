/** The buttons and the cards of Skylark Airfield as they stand on the page: how Buttercup is flown with two thumbs, what a press of the big button pushes, what there is to pick from, and what Stefan and Quinn show. */
import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { input } from "@/game/input/input";
import { hoverFor } from "@/game/logic/actionInput";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { crewOf } from "@/game/logic/highLow";
import { photoThing } from "@/game/logic/photoFlight";
import { continent } from "@/game/world/airfield/continents";
import type { AirfieldGameId, NpcId } from "@/game/world/types";
import { PLANES } from "../../canvas/worlds/airfield/palette";
import { Face } from "../art/Faces";
import { LOOP, LowPad, PhotoAlbumView, PhotoCardView, PLANE_PEDALS, PlanePad, PostCardView, turnedBy } from "./AirfieldPads";
import type { Arrow } from "./actionPad";
import { airfieldPad, lowView, planeButtons, type LowView, type PhotoCard } from "./airfieldPad";
import { FairButtons } from "./FairButtons";
import { push } from "./Steering";

const touching = vi.hoisted(() => ({ now: false }));
const speaking = vi.hoisted(() => ({ now: false }));
vi.mock("../hooks/useCanSpeak", () => ({ useCanSpeak: () => speaking.now }));
vi.mock("../hooks/useTouchMode", () => ({ useTouchMode: () => touching.now }));

/** Every button's opening tag, and what a button is called: its name, or the word on it. */
const tags = (html: string) => html.match(/<button[^>]*>/g) ?? [];
const buttons = (html: string) => html.split("<button").slice(1);
const word = (button: string) => />([^<>]+)<\/span>/.exec(button)?.[1] ?? null;
const named = (button: string) => /^[^>]*aria-label="([^"]*)"/.exec(button)?.[1] ?? word(button);
const plain = (html: string) => html.replace(/<\/?bdi[^>]*>/g, "").replace(/<[^>]*>/g, "|").replace(/\|+/g, "|");
/** What the plane is told while a thumb is on something that pushes. */
function under(what: Parameters<typeof push>[0]) {
  push(what, true);
  const told = hoverFor(input.keys, input.stick, input.jumpHeld);
  push(what, false);
  return told;
}

afterEach(() => {
  touching.now = false;
  speaking.now = false;
  for (const what of ["left", "right", "up", "back", "rise"] as const) push(what, false);
});

describe("the plane's pad", () => {
  const pad = (aloft: boolean, glow?: Arrow) => renderToStaticMarkup(createElement(PlanePad, { aloft, glow }));

  it("has the wheel, Slow and Go on the ground, and in the air Down and Up with Loop over them", () => {
    expect(buttons(pad(false)).map(named)).toEqual(["Steer left", "Steer right", "Slow down", "Go"]);
    expect(buttons(pad(false)).map(word)).toEqual([null, null, "Slow", "Go"]);
    expect(buttons(pad(true)).map(named)).toEqual(["Steer left", "Steer right", "Fly down", "Fly up", "Loop the loop"]);
    expect(buttons(pad(true)).map(word)).toEqual([null, null, "Down", "Up", "Loop"]);
    for (const aloft of [true, false]) for (const tag of tags(pad(aloft))) expect(tag).toContain('type="button"');
  });

  it("says on each button a word that its name has too, for whoever says it aloud", () => {
    for (const aloft of [true, false]) {
      for (const button of Object.values(planeButtons(aloft))) if (button) expect(button.name.toLowerCase()).toContain(button.word.toLowerCase());
    }
  });

  it("keeps the same two buttons under the thumb as she takes off: only the words on them change", () => {
    const marks = (html: string) => tags(html).slice(0, 4).map((tag) => /class="([^"]*)"/.exec(tag)![1]);
    expect(marks(pad(true))).toEqual(marks(pad(false)));
  });

  it("lights the one that takes her to the next ring, and no other", () => {
    const lit = (glow?: Arrow) => buttons(pad(true, glow)).filter((button) => /^[^>]*data-glow/.test(button)).map(named);
    expect(lit()).toEqual([]);
    expect([lit("left"), lit("right"), lit("up"), lit("down")]).toEqual([["Steer left"], ["Steer right"], ["Fly up"], ["Fly down"]]);
  });

  it("flies her as the keys do: never the jump key for Down, for that is Loop", () => {
    const still = hoverFor(input.keys, input.stick, input.jumpHeld);
    expect(under(PLANE_PEDALS.up)).toEqual({ ...still, throttle: 1 });
    expect(under(PLANE_PEDALS.down)).toEqual({ ...still, brake: 1 });
    expect(under(LOOP)).toEqual({ ...still, hop: true });
    expect(hoverFor(input.keys, input.stick, input.jumpHeld)).toEqual(still);
  });
});

describe("the pad of the games flown low", () => {
  const button = { word: "Let go!", name: "Let go of the parcel", icon: "parcel", glow: false, ready: true } as const;
  const pad = (change: Partial<NonNullable<LowView["button"]>> | null, touch = true) => {
    touching.now = touch;
    return renderToStaticMarkup(createElement(LowPad, { button: change && { ...button, ...change } }));
  };

  it("has the joystick on a touch screen, and the big button on every screen", () => {
    expect(pad({})).toContain('class="stick"');
    expect(pad({}, false)).not.toContain('class="stick"');
    for (const touch of [true, false]) expect(buttons(pad({}, touch)).map(named)).toEqual(["Let go of the parcel"]);
    // Where there is nothing to press, there is only the stick; and with a keyboard nothing at all.
    expect(pad(null)).toContain('class="stick"');
    expect(tags(pad(null))).toEqual([]);
    expect(pad(null, false)).toBe("");
  });

  it("names the key that does the same where there is a keyboard", () => {
    expect(pad({}, false)).toMatch(/<kbd[^>]*>Space<\/kbd>/);
    expect(pad({}, true)).not.toContain("<kbd");
  });

  it("lights the button at the right moment, and says when it rests", () => {
    expect(tags(pad({}))[0]).not.toMatch(/data-hint|aria-disabled/);
    expect(tags(pad({ glow: true }))[0]).toContain('data-hint=""');
    expect(tags(pad({ ready: false }))[0]).toContain('aria-disabled="true"');
    // It never goes: the keyboard keeps its place on it, and a finger still on it is felt to lift.
    expect(tags(pad({ ready: false }))[0]).not.toMatch(/\sdisabled=""/);
  });

  it("presses what the jump key presses", () => {
    expect(under(LOOP)).toMatchObject({ hop: true, throttle: 0, brake: 0, steer: 0 });
  });
});

const face = (who: NpcId) => renderToStaticMarkup(createElement(Face, { who, className: "clue__face" }));
/** A game that has asked, with some of its state changed. */
const asked = (id: AirfieldGameId, round: number, change: object = {}): ActivityGame => {
  const begun = startActivity(id, round, 5, 0);
  return { ...begun, state: { ...begun.state, said: true, ...change } } as ActivityGame;
};

describe("Stefan's card on the page", () => {
  const card = (round: number, change: object = {}) => renderToStaticMarkup(createElement(PostCardView, { card: lowView(asked("posting", round, change))!.post! }));
  const flight = (round: number) => (asked("posting", round) as Extract<ActivityGame, { id: "posting" }>).state.wanted;

  it("is a button that says it again, where there is a voice to say it", () => {
    expect(tags(card(1))).toEqual([]);
    speaking.now = true;
    for (const round of [1, 2, 3]) expect(tags(card(round))).toEqual([expect.stringMatching(/say-again.*aria-label="Say it again"/)]);
  });

  it("shows the shape of the lawn with its name; then the animal and no lawn at all; and then nothing but names", () => {
    const [shape, animal, names] = [card(1), card(2), card(3)];
    expect(shape).toContain(`data-land="${flight(1)[0]}"`);
    expect(plain(shape)).toContain(`|${continent(flight(1)[0]).name}|`);
    expect(animal).toContain(`data-animal="${continent(flight(2)[0]).animal}"`);
    expect(animal).not.toContain("data-land");
    expect(animal).not.toContain(continent(flight(2)[0]).name);
    expect(names).not.toMatch(/data-land|data-animal|clue__picture/);
    for (const id of flight(3)) expect(plain(names)).toContain(`|${continent(id).name}|`);
    for (const html of [shape, animal, names]) expect(html).toContain(face("stefan"));
  });

  it("ticks off what has been brought, for the eye and for the ear", () => {
    const [one, two] = flight(3);
    const html = card(3, { wanted: [two] });
    const items = html.split("<li").slice(1);
    expect(items.map((item) => /^[^>]*data-brought/.test(item))).toEqual([true, false]);
    expect(items[0]).toContain(continent(one).name);
    expect(items[0]).toMatch(/class="sr-only"[^>]*>[^<]*delivered/);
    expect(items[1]).not.toContain("delivered");
    expect(card(3)).not.toMatch(/data-brought|delivered/);
  });

  it("gives an animal's parcel its lawn as a picture too, once it is there", () => {
    const [home] = flight(2);
    const html = card(2, { wanted: [] });
    expect(html).toContain(`data-animal="${continent(home).animal}"`);
    expect(plain(html)).toContain(`|${continent(home).name}|`);
  });
});

/** What is on each paper of Quinn's card. It is drawn there by hand, so that nothing of it can be read off the page. */
function papers(card: PhotoCard) {
  const found: { id: string; name: string }[] = [];
  const look = (node: ReactNode) => {
    if (Array.isArray(node)) return node.forEach(look);
    if (!isValidElement<{ id?: string; name?: string; children?: ReactNode }>(node)) return;
    const { id, name, children } = node.props;
    if (id && name) found.push({ id, name });
    look(children);
  };
  look(PhotoCardView({ card }));
  return found;
}

/** The key of the paper that the photo to find is on: while it stays the same, so does the paper, and is seen to turn. */
function paperKey(card: PhotoCard): string | null {
  let key: string | null = null;
  const look = (node: ReactNode) => {
    if (Array.isArray(node)) return node.forEach(look);
    if (!isValidElement<{ className?: string; children?: ReactNode }>(node)) return;
    if (node.props.className === "photo") key = node.key;
    look(node.props.children);
  };
  look(PhotoCardView({ card }));
  return key;
}

describe("Quinn's card on the page", () => {
  const photo = (round: number, change: object = {}) => lowView(asked("spotting", round, change))!.photo!;
  const card = (round: number, change: object = {}) => renderToStaticMarkup(createElement(PhotoCardView, { card: photo(round, change) }));

  it("is a button that says it again, where there is a voice to say it", () => {
    expect(tags(card(1))).toEqual([]);
    speaking.now = true;
    for (const round of [1, 2, 3]) expect(tags(card(round))).toEqual([expect.stringMatching(/say-again.*aria-label="Say it again"/)]);
  });

  it("shows the photo to find, turned as it is asked for", () => {
    const html = card(1);
    expect(html.match(/<canvas/g)).toHaveLength(1);
    expect(html).toContain(face("quinn"));
    expect(html).toMatch(/<canvas[^>]*role="img"[^>]*aria-label="The photo"/);
    // It is not told what it is of: that is what is asked.
    expect(html).not.toContain(photo(1).thing);
    const turned = photo(3).turned;
    expect(turned).toBeGreaterThan(0);
    expect(card(3)).toContain(`--turned:${turnedBy(turned)}`);
    expect(card(1)).toContain("--turned:0");
  });

  it("turns it back the shorter way round when it is taken", () => {
    expect([0, 1, 2, 3].map((turned) => turnedBy(turned as 0 | 1 | 2 | 3))).toEqual([0, 1, 2, -1]);
  });

  it("is another paper for the next photo, which comes up turned as it is, and gives nothing away; and the same one as it is turned back", () => {
    const { state } = asked("spotting", 3) as Extract<ActivityGame, { id: "spotting" }>;
    const [first, second] = state.photos;
    const card = photo(3);
    expect(card.thing).toBe(first.thing);
    expect(paperKey(card)).not.toBeNull();
    for (const turned of [0, 1, 2, 3] as const) expect(paperKey({ ...card, turned, taken: turned === 0 })).toBe(paperKey(card));
    expect(second.thing).not.toBe(first.thing);
    expect(paperKey({ ...card, thing: second.thing, turned: second.turned })).not.toBe(paperKey(card));
  });

  it("puts what Milo's own picture shows beside it, with no mark of right or wrong on it, and a tick on the one he has found", () => {
    const other = asked("spotting", 1) as Extract<ActivityGame, { id: "spotting" }>;
    const wrong = other.state.photos[1].thing;
    const html = card(1, { other: wrong, played: 5, since: 4 });
    expect(html.match(/<canvas/g)).toHaveLength(2);
    // Each of the two papers shows its own photo, and says which one it is.
    expect(papers(photo(1, { other: wrong, played: 5, since: 4 }))).toEqual([{ id: photo(1).thing, name: "The photo" }, { id: wrong, name: "Your picture" }]);
    expect(plain(html)).toContain("|Yours|");
    expect(html).not.toContain("photo__tick");
    const found = card(1, { phase: "rest", right: 1, album: [photoThing(other.state.photos[0].thing).id] });
    expect(found.match(/<canvas/g)).toHaveLength(1);
    expect(found).toContain("photo__tick");
  });

  it("has an album with a place for every photo, and says how many are in it", () => {
    const album = (photos: readonly string[], room: number) => renderToStaticMarkup(createElement(PhotoAlbumView, { album: { photos: photos as never, room } }));
    const some = album(["heart", "pier"], 4);
    expect(some).toContain('aria-label="2 of 4 photos in the album"');
    expect(some.match(/class="album__one"/g)).toHaveLength(4);
    expect(some.match(/data-done=""/g)).toHaveLength(2);
    expect(some.match(/<canvas/g)).toHaveLength(2);
    expect(album([], 3)).not.toContain("<canvas");
  });
});

describe("what there is to pick from in the two played standing", () => {
  const html = (id: "landing" | "balancing", round: number, change: object = {}) => renderToStaticMarkup(createElement(FairButtons, { pad: airfieldPad(asked(id, round, change))! }));

  it("are Yasmin's planes, each with its number, and a tick on those that are down", () => {
    const planes = [300, 900, 200].map((n, i) => ({ n, shown: i < 1, landed: i === 1 }));
    const drawn = html("landing", 1, { planes, pick: 0 });
    expect(drawn).toContain('aria-label="Planes"');
    expect(buttons(drawn).map((one) => /data-tap="(\d)"/.exec(one)?.[1])).toEqual(["0", "1", "2"]);
    expect(buttons(drawn).map(word)).toEqual(["300", "900", "200"]);
    expect(buttons(drawn).map((one) => one.includes("fair-pad__laid"))).toEqual([false, true, false]);
    // Those to be seen in the sky are in the colors they have there, and the one that waits in a cloud is a cloud.
    const crew = crewOf((asked("landing", 1, { planes }) as Extract<ActivityGame, { id: "landing" }>).state);
    expect(buttons(drawn).map((one) => one.includes('data-plane=""'))).toEqual([true, true, false]);
    expect(buttons(drawn).map((one) => one.includes('data-cloud=""'))).toEqual([false, false, true]);
    for (const i of [0, 1]) expect(buttons(drawn)[i]).toContain(PLANES[crew[i] as keyof typeof PLANES].color);
    expect(drawn).not.toContain("data-half");
  });

  it("are Rufus's holds, each with the number it has in the plane and the crates in it", () => {
    const drawn = html("balancing", 3, { side: "tail", ours: [2, 2], crates: 2, theirs: [4], pick: 1 });
    expect(drawn).toContain('aria-label="Holds"');
    expect(buttons(drawn).map(word)).toEqual(["1", "2", "3", "4"]);
    expect(buttons(drawn).map((one) => (one.match(/data-crate=""/g) ?? []).length)).toEqual([0, 2, 0, 0]);
    expect(drawn).toContain('data-half="right"');
    expect(html("balancing", 1, { side: "nose" })).toContain('data-half="left"');
  });
});
