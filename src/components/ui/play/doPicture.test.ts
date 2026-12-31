/** The picture on the big green button: there is one for every word such a button can have, and for every way a talk can end. */
import { describe, expect, it } from "vitest";
import { partyScript, sukisScript } from "@/game/chapter/words";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { npcDialog, type DialogScript } from "@/game/logic/dialogs";
import { createProgress } from "@/game/logic/progression";
import { AIRFIELD_GAMES, FUNFAIR_GAMES } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { airfieldPad, lowView } from "./airfieldPad";
import { castleView } from "./castlePad";
import { doPicture, talkPicture } from "./doPicture";
import { fairPad } from "./funfairPad";
import { gardenPad } from "./gardenPad";
import { quayPad } from "./harbourPad";
import { pressPad } from "./railwayPad";

const RAILWAY = ["coupling", "shunting", "chiming", "routing"] as const;
const QUAY = ["paying", "sharing", "mooring", "tallying"] as const;
const GARDEN = ["planting", "doubling", "slicing", "drumming"] as const;
const CASTLE = ["spelling", "rhyming", "telling", "shelving"] as const;

/** A round of a game at each of the points its big button is different at. */
function rounds(id: ActivityGame["id"]): ActivityGame[] {
  return [1, 2, 3].flatMap((round) =>
    ["play", "rest"].map((phase) => {
      const game = startActivity(id, round, 5, 0);
      return { ...game, state: { ...game.state, said: true, ...(phase === "rest" ? { phase } : {}) } } as ActivityGame;
    }),
  );
}

/** The words of the big buttons on these islands. */
function words(): Set<string> {
  const all = new Set<string>();
  const add = (word: string | null | undefined) => {
    if (word) all.add(word);
  };
  for (const id of RAILWAY) for (const game of rounds(id)) add(pressPad(game)?.go.text);
  for (const id of QUAY) for (const game of rounds(id)) for (const act of quayPad(game)?.acts ?? []) if (!act.icon) add(act.label);
  for (const id of GARDEN) for (const game of rounds(id)) add(gardenPad(game)?.go?.label);
  for (const id of CASTLE) for (const game of rounds(id)) add(castleView(game, true)?.pad.go?.label);
  return all;
}

describe("the picture on the big green button", () => {
  it("is there for every word on the railway, the quay, in the garden and in the castle", () => {
    const all = [...words()];
    expect(all).toEqual(expect.arrayContaining(["Whistle!", "Send it!", "Ring!", "Send!", "Pay!", "All fair!", "Just as long!", "Plant", "Shine", "Cut", "Serve", "Hang it up", "Go on"]));
    for (const word of all) expect(doPicture(word), word).not.toBeNull();
  });

  it("is there on every big button of the fair and the airfield, whatever is in hand", () => {
    const seen = new Set<string>();
    for (const id of [...FUNFAIR_GAMES, ...AIRFIELD_GAMES]) {
      for (const round of [1, 2, 3]) {
        const begun = startActivity(id, round, 5, 0);
        const as = (change: object) => ({ ...begun, state: { ...begun.state, said: true, ...change } }) as ActivityGame;
        for (const now of id === "coasting" ? [as({}), as({ held: true })] : [as({})]) {
          for (const button of [fairPad(now)?.go, fairPad(now)?.undo, airfieldPad(now)?.go, airfieldPad(now)?.undo, lowView(now)?.button]) {
            if (!button) continue;
            seen.add(button.word);
            expect(button.icon, `${button.word} in ${id}`).not.toBeNull();
          }
        }
      }
    }
    expect([...seen]).toEqual(expect.arrayContaining(["Send", "Put down", "Roll", "Take back", "Turn", "Let go!", "Click!"]));
  });

  it("is the same for the same thing, and nothing for a word that is no big button's", () => {
    expect(doPicture("Send!")).toBe(doPicture("Send it!"));
    expect(doPicture("Give the change!")).toBe(doPicture("Pay!"));
    expect(doPicture("Jump")).toBeNull();
    expect(doPicture("")).toBeNull();
  });
});

describe("the picture on the last button of a talk", () => {
  const start = createProgress();
  /** What a friend says at the start, while the little ones are out, once they are found, and when all is done. */
  const talks = (): DialogScript[] =>
    ALL_WORLDS.flatMap((world) => {
      const page = start[world.id];
      const all = world.mission.littleOnes.map(({ id }) => id);
      const stages = [page, { ...page, mission: "active" as const }, { ...page, mission: "active" as const, found: all }, { ...page, mission: "complete" as const, found: all }];
      return stages.flatMap((now) => world.npcs.map((npc) => npcDialog(npc.id, { ...start, [world.id]: now })));
    });

  it("shows what comes next: play, look for somebody, a cheer, a flight, a photograph, or just that all is well", () => {
    const ways = new Map<string, Set<string>>();
    for (const { action, actionLabel } of [...talks(), sukisScript(start), partyScript("quinn", start)]) {
      const picture = talkPicture(action);
      ways.set(action?.type ?? "none", (ways.get(action?.type ?? "none") ?? new Set()).add(picture));
      if (!action) expect(actionLabel).toBeUndefined();
    }
    expect(Object.fromEntries([...ways].map(([way, pictures]) => [way, [...pictures]]))).toEqual({
      "start-puzzle": ["play"],
      "start-rescue": ["find"],
      "complete-rescue": ["hooray"],
      fly: ["planeIn"],
      photograph: ["camera"],
      none: ["check"],
    });
  });
});
