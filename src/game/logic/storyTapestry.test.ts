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

  it("shows the sentence of the picture the child picks out, none before that, and says nothing of it by itself", () => {
    const opening = tickTapestry(startTapestry(2, 3, 0), 0.05);
    let s = opening.state;
    expect(opening.events).toEqual([{ type: "ask", story: s.story, count: 4, first: true }]);
    expect([s.chosen, lineAt(s)]).toEqual([null, ""]);
    // The first press of an arrow picks one out, and each one after it goes along the line.
    for (let at = 0; at < 4; at++) {
      const step = pressTapestry(s, "right");
      expect(step.events).toEqual([]);
      s = step.state;
      expect([s.pick, s.chosen]).toEqual([at, s.played]);
      expect(lineAt(s)).toBe(s.lines[s.laid[at]]);
    }
    expect(pressTapestry(s, "right").state).toBe(s);
    expect(pressTapestry(s, "left").state.pick).toBe(2);
    // Once all of them hang there is none picked out.
    expect(lineAt(woven(s))).toBe("");
  });

  it("hangs what comes next, and says of what comes later which it was", () => {
    let s = begun(2, 3);
    const later = s.laid.indexOf(2);
    const slip = choosePicture(s, later);
    expect(slip.events).toEqual([{ type: "later", line: s.lines[2], hung: 0, count: 4 }]);
    // It can still be read, and thought about.
    expect(slip.state).toMatchObject({ hung: 0, laid: s.laid, shook: { place: later, at: s.played }, pick: later, chosen: s.played });
    for (let i = 0; i < 4; i++) {
      const at = s.laid.indexOf(i);
      const step = choosePicture(s, at);
      expect(step.events[0]).toEqual({ type: "hang", picture: i, line: s.lines[i], left: 3 - i });
      if (i === 3) expect(step.events[1]).toMatchObject({ type: "whole", story: s.story });
      s = step.state;
      expect(s.hung).toBe(i + 1);
      // What hangs is no longer there to be chosen, and none of the others is until the child says so.
      expect(choosePicture(s, at).events).toEqual([]);
      expect([s.chosen, lineAt(s)]).toEqual([null, ""]);
      if (i < 3) expect(s.laid[s.pick]).toBeGreaterThan(i);
    }
    expect(s.phase).toBe("rest");
  });

  it("only reads a picture at the first tap, and hangs it at the second, wherever it hangs and however many hang already", () => {
    let taps = 0;
    for (const round of [1, 2, 3]) for (const seed of [3, 8, 21]) {
      let s = begun(round, seed);
      while (s.phase === "play") {
        // A moment after the last one was hung, for a child who has looked at what is left.
        s = { ...s, played: s.played + 1 };
        for (const [at, picture] of s.laid.entries()) {
          if (picture < s.hung) continue;
          taps++;
          const first = tapPicture(s, at);
          expect(first.events).toEqual([]);
          expect(first.state).toMatchObject({ pick: at, chosen: s.played, hung: s.hung, tries: 0, right: s.right });
          expect(lineAt(first.state)).toBe(s.lines[picture]);
          // A tap that comes quickly after it is still the first one, and so is a press: nothing is hung unread.
          const soon = { ...first.state, played: first.state.played + 0.2 };
          expect(tapPicture(soon, at)).toEqual({ state: soon, events: [] });
          expect(pressTapestry(soon, "go")).toEqual({ state: soon, events: [] });
          const read = { ...first.state, played: first.state.played + 0.6 };
          expect(tapPicture(read, at)).toEqual(choosePicture(read, at));
          expect(pressTapestry(read, "go")).toEqual(choosePicture(read, at));
          // A tap on another one reads that.
          const other = s.laid.findIndex((p, i) => p >= s.hung && i !== at);
          if (other >= 0) expect(tapPicture(read, other)).toMatchObject({ state: { pick: other, chosen: read.played, hung: s.hung, tries: 0 }, events: [] });
          // Whoever knows which one it is can go along to it with the keys, and press at once.
          const along = pressTapestry(read, "right").state;
          if (along !== read) expect(pressTapestry(along, "go")).toEqual(choosePicture(along, along.pick));
        }
        // The big button has nothing to hang before one is picked out: it picks out one that is there.
        const go = pressTapestry(s, "go");
        expect(go.events).toEqual([]);
        expect(go.state).toMatchObject({ chosen: s.played, hung: s.hung, tries: 0 });
        expect(lineAt(go.state)).not.toBe("");
        expect(tapPicture(s, 7).state).toBe(s);
        s = choosePicture(s, tapestryNext(s)!).state;
        // The second half of the press that hung it picks out none of the others.
        const twice = { ...s, played: s.played + 0.2 };
        if (s.phase === "play") expect(pressTapestry(twice, "go")).toEqual({ state: twice, events: [] });
      }
    }
    expect(taps).toBeGreaterThan(60);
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
      if (Math.abs(seconds % 1) < 0.01 || Math.abs((seconds % 1) - 1) < 0.01) {
        const on = pressTapestry(s, "go");
        // Whatever was being said is over then.
        if (on.state !== s) expect(on.events).toEqual([{ type: "onward" }]);
        else expect(on.events).toEqual([]);
        s = on.state;
      }
    }
    expect(heard).toEqual(["tell", "tell", "tell", "ask"]);
    expect(seconds).toBeLessThan(7);
  });

  it("takes the two halves of a quick double press for one: no picture is gone past before it is seen", () => {
    let s = woven(begun(3, 8));
    const step = () => {
      const { state, events } = tickTapestry(s, s.time + 0.05);
      s = state;
      return events.filter((e) => e.type === "tell").length;
    };
    while (step() === 0);
    for (let i = 0; i < 20; i++) step();
    // Both in one moment: told once, and one picture further.
    const on = pressTapestry(s, "go");
    expect(on.events).toHaveLength(1);
    expect(pressTapestry(on.state, "go")).toEqual({ state: on.state, events: [] });
    s = on.state;
    expect(step()).toBe(1);
    expect(s.telling).toBe(2);
    // The second half comes a moment later, when the next picture is already there.
    for (let i = 0; i < 4; i++) step();
    expect(pressTapestry(s, "go")).toEqual({ state: s, events: [] });
    for (let i = 0; i < 6; i++) step();
    expect(pressTapestry(s, "go").events).toHaveLength(1);
  });

  it("does not begin the next sentence while somebody is still talking, and tells every one of them all the same", () => {
    let s = woven(begun(2, 8));
    const from = s.played;
    const told: [number, string][] = [];
    // Walter takes 3 seconds over the ending, and 6 over each sentence: longer than its picture has.
    let busy = 3;
    while (s.phase === "rest" && s.played - from < 60) {
      const step = tickTapestry(s, s.time + 0.05, s.played - from < busy);
      s = step.state;
      for (const e of step.events) {
        told.push([s.played - from, e.type]);
        if (e.type === "tell") busy = s.played - from + 6;
      }
    }
    expect(told.map(([, what]) => what)).toEqual(["tell", "tell", "tell", "tell", "ask"]);
    expect(told[0][0]).toBeGreaterThanOrEqual(3);
    expect(told[0][0]).toBeLessThan(3.5);
    for (let i = 1; i < told.length; i++) {
      expect(told[i][0] - told[i - 1][0], `the ${i + 1}th`).toBeGreaterThanOrEqual(6);
      expect(told[i][0] - told[i - 1][0], `the ${i + 1}th`).toBeLessThan(6.8);
    }
  });

  it("goes on telling though somebody never stops talking", () => {
    let s = woven(begun(1, 8));
    let tells = 0;
    let seconds = 0;
    for (; s.phase === "rest" && seconds < 200; seconds += 0.05) {
      const step = tickTapestry(s, s.time + 0.05, true);
      s = step.state;
      tells += step.events.filter((e) => e.type === "tell").length;
    }
    expect(tells).toBe(3);
    expect(seconds).toBeLessThan(90);
  });
});
