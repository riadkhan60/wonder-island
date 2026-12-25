/** What is on the screen in Friendship Field, and when: the four calls, the little map, a name, and the button for the next picture. */
import { describe, expect, it } from "vitest";
import { TOGETHER, callAll, lookFromAbove, newField, sowAgain, tickField, type CallName, type FieldState } from "@/game/chapter/field";
import { FIELD_START } from "@/game/chapter/fieldPlaces";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { CALLS, callLook, fieldView, roomOn } from "./fieldView";

/** The field a while after everybody has come. */
const together = (over: Partial<FieldState> = {}): FieldState => ({
  ...newField(0, 0, false),
  stage: "together",
  now: 40,
  since: 6,
  told: 14,
  still: 2,
  came: Object.fromEntries(WORLD_IDS.map((world) => [world, 2])) as Record<WorldId, number>,
  at: { x: FIELD_START.x, y: FIELD_START.y, z: FIELD_START.z },
  ...over,
});
const call = (field: FieldState, name: CallName): FieldState => callAll(field, name, 0).state;

describe("what the screen shows in Friendship Field", () => {
  it("has nothing to press as he comes, for nobody is there yet who could be called", () => {
    expect(fieldView(newField(0, 0, false))).toMatchObject({ calls: false, again: false, above: false, near: null });
  });

  it("has the calls and the map for as long as he is on the ground with them, whatever they are doing", () => {
    expect(fieldView(together()).calls).toBe(true);
    for (const name of CALLS) expect(fieldView(call(together(), name)).calls, name).toBe(true);
  });

  it("clears the picture while the field is looked at from above", () => {
    for (const stage of ["rises", "looks", "lands"] as const) expect(fieldView(together({ stage, painted: { at: 39, x: 0, z: 0 } })), stage).toMatchObject({ calls: false, again: false, above: true });
    expect(fieldView(lookFromAbove(together()).state).above).toBe(true);
    expect(fieldView(together()).above).toBe(false);
  });

  it("offers the next picture once this one is done, and not before", () => {
    expect(fieldView(together()).again).toBe(false);
    const done = together({ painted: { at: 20, x: 0, z: 0 } });
    expect(fieldView(done).again).toBe(true);
    expect(fieldView(sowAgain(done).state).again).toBe(false);
    // It steps aside while they stand in a shape, which is to be looked at.
    expect(fieldView(call(done, "shape")).again).toBe(false);
    for (const name of ["hooray", "line", "hug"] as const) expect(fieldView(call(done, name)).again, name).toBe(true);
  });

  it("names whoever he is with", () => {
    expect(fieldView(together({ near: "olive" })).near).toBe("olive");
    expect(fieldView(together()).near).toBeNull();
  });

  it("is the same from one picture to the next as long as nothing changes, so that nothing is drawn anew", () => {
    const field = call(together({ near: "olive" }), "line");
    const input = { milo: { ...FIELD_START }, hands: false, hopped: false, view: field.view, ready: () => true, near: "olive", open: 0.1 };
    let [later, last] = [field, field.now];
    for (let i = 0; i < 20; i++) later = tickField(later, (last += 1 / 30), input).state;
    expect(later).not.toEqual(field);
    expect(JSON.stringify(fieldView(later))).toBe(JSON.stringify(fieldView(field)));
  });
});

describe("the four calls", () => {
  it("are always the same four in the same order, which is that of the keys 1 to 4", () => {
    expect(CALLS).toEqual(["hooray", "line", "shape", "hug"]);
  });

  it("each have a picture, one short word and a colour of their own", () => {
    const looks = CALLS.map((name) => callLook(name, fieldView(together())));
    for (const what of ["icon", "word", "tone"] as const) expect(new Set(looks.map((look) => look[what])).size, what).toBe(4);
    for (const { word } of looks) expect(word, word).toMatch(/^[A-Z][a-z]{2,5}$/);
    // Whoever only hears the button hears the same word that stands on it.
    for (const { word, label } of looks) expect(label.toLowerCase(), label).toContain(word.toLowerCase());
  });

  it("show which shape comes next, by its picture and its name", () => {
    let field = together();
    const next = [];
    for (let i = 0; i < 5; i++) {
      next.push(callLook("shape", fieldView(field)));
      field = call({ ...field, now: field.now + 5 }, "shape");
    }
    expect(next.map(({ icon }) => icon)).toEqual(["heart", "star", "smile", "ring", "heart"]);
    expect(next.map(({ word }) => word)).toEqual(["Heart", "Star", "Smile", "Dance", "Heart"]);
    expect(new Set(next.map(({ label }) => label)).size).toBe(4);
    // It stays the button that it was.
    expect(new Set(next.map(({ tone }) => tone)).size).toBe(1);
  });

  it("tell that they stand in a line, until they are together again", () => {
    const line = call(together(), "line");
    expect(fieldView(together()).inLine).toBe(false);
    expect(fieldView(line).inLine).toBe(true);
    // Whoever only hears the button hears how to get out of it.
    expect(callLook("line", fieldView(line)).label).toMatch(/together/);
    expect(callLook("line", fieldView(together())).label).not.toMatch(/together/);
    expect(fieldView(call({ ...line, now: line.now + TOGETHER.press + 1 }, "line")).inLine).toBe(false);
    expect(fieldView(call(together(), "shape")).inLine).toBe(false);
  });
});

describe("a call that waits until he stands still", () => {
  const running = (name: CallName) => call(together({ still: 0 }), name);

  it("is the button that stays down, still with the shape that is coming", () => {
    expect(fieldView(together()).waits).toBeNull();
    for (const name of ["shape", "hug"] as const) {
      const view = fieldView(running(name));
      expect(view.waits).toBe(name);
      expect(view.next).toBe("heart");
      expect(view.calls).toBe(true);
    }
    // Those that do not have to wait, and one that has begun.
    for (const name of ["hooray", "line"] as const) expect(fieldView(running(name)).waits, name).toBeNull();
    expect(fieldView(call(together({ still: 1 }), "hug")).waits).toBeNull();
  });
});

describe("the part of the screen that nothing stands in", () => {
  it("is told in shares of the screen, from its top left corner, wherever the game stands on the page", () => {
    const screen = { left: 100, top: 40, width: 800, height: 400 };
    const room = roomOn(screen, { left: 300, top: 60, width: 400, height: 260 })!;
    for (const [side, share] of Object.entries({ left: 0.25, right: 0.75, top: 0.05, bottom: 0.7 })) expect(room[side as keyof typeof room], side).toBeCloseTo(share, 9);
    expect(roomOn(screen, screen)).toEqual({ left: 0, right: 1, top: 0, bottom: 1 });
  });

  it("is nothing while there is no screen, or no room is left on it: then it is not known", () => {
    const screen = { left: 0, top: 0, width: 800, height: 400 };
    expect(roomOn({ ...screen, width: 0 }, screen)).toBeNull();
    expect(roomOn({ ...screen, height: 0 }, screen)).toBeNull();
    expect(roomOn(screen, { left: 10, top: 10, width: 0, height: 200 })).toBeNull();
    expect(roomOn(screen, { left: 10, top: 10, width: 300, height: 0 })).toBeNull();
  });
});
