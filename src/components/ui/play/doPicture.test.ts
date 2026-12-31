/** The picture on the big green button: there is one for every word such a button can have. */
import { describe, expect, it } from "vitest";
import { startActivity, type ActivityGame } from "@/game/logic/activities";
import { castleView } from "./castlePad";
import { doPicture } from "./doPicture";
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

  it("is the same for the same thing, and nothing for a word that is no big button's", () => {
    expect(doPicture("Send!")).toBe(doPicture("Send it!"));
    expect(doPicture("Give the change!")).toBe(doPicture("Pay!"));
    expect(doPicture("Jump")).toBeNull();
    expect(doPicture("")).toBeNull();
  });
});
