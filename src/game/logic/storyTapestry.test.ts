import { describe, expect, it } from "vitest";
import { STORIES, storyLines } from "./storyWords";
import { TAPESTRY, choosePicture, lineAt, pressTapestry, startTapestry, tapPicture, tapestryNext, tickTapestry, type TapestryEvent, type TapestryState } from "./storyTapestry";

const begun = (round: number, seed: number) => tickTapestry(startTapestry(round, seed, 0), 0.05).state;
const woven = (state: TapestryState) => {
  let s = state;
  while (s.phase === "play") s = choosePicture(s, tapestryNext(s)!).state;
  return s;
};

describe("The Story Tapestry", () => {
  it("lays out three pictures, then four, then five, never in the right order already", () => {
    for (const round of [1, 2, 3] as const) for (let seed = 0; seed < 200; seed++) {
      const s = startTapestry(round, seed, 0);
      const count = round + 2;
      expect([...s.laid].sort()).toEqual(Array.from({ length: count }, (_, i) => i));
      expect(s.laid).not.toEqual([...s.laid].sort());
      expect(s.lines).toEqual(storyLines(STORIES.find((story) => story.id === s.story)!, count as 3 | 4 | 5));
    }
  });

  it("tells two different stories in a round, and comes to all six", () => {
    for (const round of [1, 2, 3]) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 80; seed++) {
        const s = woven(begun(round, seed));
        let t = s;
        while (t.phase === "rest") t = tickTapestry(t, t.time + 0.1).state;
        expect(t.phase).toBe("play");
        expect(t.story).not.toBe(s.story);
        seen.add(s.story);
        seen.add(t.story);
      }
      expect(seen.size).toBe(6);
    }
    expect(TAPESTRY.turns).toBe(2);
  });

  it("shows the sentence of the picture that is picked out, and says nothing of it by itself", () => {
    const opening = tickTapestry(startTapestry(2, 3, 0), 0.05);
    let s = opening.state;
    expect(opening.events).toEqual([{ type: "ask", story: s.story, count: 4, first: true }]);
    for (let at = 0; at < 4; at++) {
      expect(s.pick).toBe(at);
      expect(lineAt(s)).toBe(s.lines[s.laid[at]]);
      const step = pressTapestry(s, "right");
      expect(step.events).toEqual([]);
      s = step.state;
    }
    // Once all of them hang there is none picked out.
    expect(lineAt(woven(s))).toBe("");
  });

  it("hangs what comes next, and says of what comes later which it was", () => {
    let s = begun(2, 3);
    const later = s.laid.indexOf(2);
    const slip = choosePicture(s, later);
    expect(slip.events).toEqual([{ type: "later", line: s.lines[2], hung: 0, count: 4 }]);
    expect(slip.state).toMatchObject({ hung: 0, laid: s.laid, shook: { place: later, at: s.played } });
    for (let i = 0; i < 4; i++) {
      const at = s.laid.indexOf(i);
      const step = choosePicture(s, at);
      expect(step.events[0]).toEqual({ type: "hang", picture: i, line: s.lines[i], left: 3 - i });
      if (i === 3) expect(step.events[1]).toMatchObject({ type: "whole", story: s.story });
      s = step.state;
      expect(s.hung).toBe(i + 1);
      // What hangs is no longer there to be chosen, and the pick moves on to one that is.
      expect(choosePicture(s, at).events).toEqual([]);
      if (i < 3) expect(s.laid[s.pick]).toBeGreaterThan(i);
    }
    expect(s.phase).toBe("rest");
  });

  it("picks a picture out at the first tap, so that its sentence can be read, and hangs it at the second", () => {
    const s = begun(1, 3);
    const at = s.laid.indexOf(0) === 0 ? 1 : s.laid.indexOf(0);
    const first = tapPicture(s, at);
    expect(first.events).toEqual([]);
    expect(first.state).toMatchObject({ pick: at, hung: 0, tries: 0 });
    // A tap that comes quickly after it is still the first one: nothing is hung unread.
    const soon = { ...first.state, played: first.state.played + 0.2 };
    expect(tapPicture(soon, at)).toEqual({ state: soon, events: [] });
    const read = { ...first.state, played: first.state.played + 0.6 };
    expect(tapPicture(read, at)).toEqual(choosePicture(read, at));
    expect(tapPicture(s, 7).state).toBe(s);
  });

  it("tells the whole story through at the end, a picture at a time, before the next", () => {
    let s = woven(begun(3, 8));
    const told: [number, TapestryEvent][] = [];
    const from = s.played;
    while (s.phase === "rest") {
      const step = tickTapestry(s, s.time + 0.05);
      s = step.state;
      for (const e of step.events) told.push([s.played - from, e]);
    }
    const lines = told.filter(([, e]) => e.type === "tell");
    expect(lines).toHaveLength(5);
    const woven5 = woven(begun(3, 8));
    lines.forEach(([at, e], i) => {
      expect(e).toEqual({ type: "tell", picture: i, line: woven5.lines[i] });
      expect(at).toBeCloseTo(TAPESTRY.before + i * TAPESTRY.each, 0);
    });
    // Long enough for the longest sentence, and the last one is heard to its end as well.
    expect(TAPESTRY.each).toBeGreaterThanOrEqual(4);
    const [end, next] = told[told.length - 1];
    expect(next.type).toBe("ask");
    expect(end - lines[4][0]).toBeGreaterThanOrEqual(TAPESTRY.each - 0.1);
  });

  it("goes on to the next picture of the telling when asked, and on from the last, and skips none", () => {
    let s = woven(begun(1, 8));
    const heard: string[] = [];
    let seconds = 0;
    while (s.phase === "rest") {
      seconds += 0.05;
      const step = tickTapestry(s, s.time + 0.05);
      s = step.state;
      for (const e of step.events) heard.push(e.type);
      // A child who wants to go on presses once a second.
      if (Math.abs(seconds % 1) < 0.01 || Math.abs((seconds % 1) - 1) < 0.01) s = pressTapestry(s, "go").state;
    }
    expect(heard).toEqual(["tell", "tell", "tell", "ask"]);
    expect(seconds).toBeLessThan(7);
  });
});
