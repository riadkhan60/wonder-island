import { describe, expect, it } from "vitest";
import { APPLE, POND, POT_HOUSES, STREAM, TEAPOT, HILL } from "@/game/world/garden/sites";
import { GARDEN_GAMES } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { type ActivityEvent, type ActivityGame } from "./activities";
import { activityWords } from "./actionWords";
import { DRUMMING, startDrumming, type DrumEvent, type DrumState, type DrumWant } from "./beatAndRest";
import { npcDialog } from "./dialogs";
import { MINIGAMES } from "./minigames";
import { jobAsk, welcomeLine } from "./narration";
import { SLICING, pressSlicing, sliceToward, startSlicing } from "./petalCake";
import { BADGES, completeMission, completePuzzleRound, createProgress, findLittleOne, startMission } from "./progression";

const garden = getWorld("garden");
const buglets = garden.mission.littleOnes.map((b) => b.id);
const found = (ids: string[]) => ids.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "garden"));
const done = GARDEN_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());

describe("the words of Dewdrop Garden", () => {
  it("welcomes Milo and tells him that Shimmer is his to ride", () => {
    expect(welcomeLine("garden", createProgress())).toMatch(/Dewdrop Garden.*Shimmer the dragonfly/);
    expect(jobAsk("prop")).toMatch(/twig/);
  });

  it("has Lacey ask for her five buglets, count them, and thank Milo", () => {
    const ask = npcDialog("lacey", createProgress());
    expect(ask.action).toEqual({ type: "start-rescue" });
    expect(ask.lines.join(" ")).toMatch(/Fleck, Freckle, Smudge, Pippin and Polka/);
    expect(npcDialog("lacey", found([])).lines[0]).toBe("My five buglets are still out among the stems.");
    expect(npcDialog("lacey", found(buglets.slice(0, 4))).lines[0]).toBe("You found four! Only one more to find.");
    expect(npcDialog("lacey", found(buglets)).action).toEqual({ type: "complete-rescue" });
    expect(npcDialog("lacey", completeMission(found(buglets), "garden")).lines[0]).toMatch(/^Thank you/);
  });

  it("gives every buglet a hint that is true", () => {
    const at = Object.fromEntries(garden.mission.littleOnes.map((b) => [b.id, b]));
    // West is the way x falls, and north the way z falls.
    expect(npcDialog("lacey", found([])).lines[1]).toBe("Fleck plays in the grass, not far from your teapot.");
    expect(at.fleck.x).toBeLessThan(TEAPOT.x - 10);
    expect(Math.abs(at.fleck.z - TEAPOT.z)).toBeLessThan(10);
    expect(npcDialog("lacey", found(["fleck"])).lines[1]).toBe("Freckle is by the sea, close to the mossy hill.");
    expect(at.freckle.z).toBeLessThan(HILL.z - HILL.radius);
    expect(garden.coastRadius(Math.atan2(at.freckle.z, at.freckle.x)) - Math.hypot(at.freckle.x, at.freckle.z)).toBeLessThan(25);
    expect(npcDialog("lacey", found(["fleck", "freckle"])).lines[1]).toBe("Smudge plays in the grass, between the fallen apple and the stream.");
    expect(at.smudge.z).toBeLessThan(APPLE.z);
    expect(at.smudge.z).toBeGreaterThan(STREAM.points[3].z);
    expect(npcDialog("lacey", found(["fleck", "freckle", "smudge"])).lines[1]).toMatch(/^Pippin.*far side of the pond/);
    expect(at.pippin.z).toBeLessThan(POND.z - POND.radius);
    expect(npcDialog("lacey", found(["fleck", "freckle", "smudge", "pippin"])).lines[1]).toBe("Polka plays in the grass, past Bert the Beetle.");
    for (const pot of POT_HOUSES) expect(at.polka.z).toBeGreaterThan(pot.z + 10);
  });

  it("hosts each game by a friend of its own, who says hello, how it is played, and afterwards the name on the sticker", () => {
    const stickers = { skimming: "pond-flyer", planting: "row-planter", doubling: "double-dazzler", mirroring: "mirror-painter", slicing: "cake-cutter", drumming: "beat-keeper" } as const;
    expect(GARDEN_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["darcy", "anton", "ember", "bert", "barnaby", "griff"]);
    for (const game of GARDEN_GAMES) {
      const { host } = MINIGAMES[game];
      const invite = npcDialog(host, createProgress());
      expect(invite.action, game).toEqual({ type: "start-puzzle", puzzle: game });
      expect(invite.lines, game).toHaveLength(3);
      expect(invite.lines[0], game).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! /);
      const again = npcDialog(host, done);
      expect(again.actionLabel, game).toBe("Play again!");
      expect(again.lines[0].toLowerCase(), game).toContain(`a ${BADGES[stickers[game]].title.toLowerCase()}, milo!`);
      expect(again.lines[1], game).toMatch(/^Do you want to .* again\?$/);
      for (const words of [...invite.lines, ...again.lines]) {
        expect(words.length, words).toBeLessThanOrEqual(90);
        expect(words, words).not.toMatch(/\b(win|won|lose|lost|hurry|quick|fast|late|crash|smash|hit|break|broke|sting|bite|eat|web|catch|trap)\b/i);
      }
    }
  });
});

describe("what is said in the garden's games", () => {
  const cake = (round: number) => startSlicing(round, 3, 0);
  const said = (activity: ActivityEvent, game: ActivityGame) => activityWords(activity, game)?.line ?? null;

  it("sends the cutter the way that makes four quarters, never on past them", () => {
    for (const at of SLICING.angles.keys()) {
      const s = { ...cake(2), at };
      const way = sliceToward(s);
      const event = pressSlicing(s, "go").events[1];
      const line = said({ game: "slicing", event } as ActivityEvent, { id: "slicing", state: s });
      if (way === "go") expect(line).toBe("Four quarters, all the same!");
      else expect(line, `${SLICING.angles[at]} degrees`).toBe(`Some parts are bigger. Turn the cutter to the ${way}!`);
    }
  });

  it("has Griff say how the row went and what comes, once and no more", () => {
    const words = (event: DrumEvent, changes: Partial<DrumState> = {}, round = 1) => said({ game: "drumming", event }, { id: "drumming", state: { ...startDrumming(round, 3, 0), ...changes } });
    expect(words({ type: "other", why: "beat" }, { tries: 1 })).toBe("One tap for every flower. Let's hear it again!");
    expect(words({ type: "other", why: "rest" }, { tries: 2 })).toBe("A ring is a rest. Shh! Let's hear it again!");
    // From now on the light waits for them at each flower: that is worth more than what went wrong.
    for (const why of ["beat", "rest"] as const) expect(words({ type: "other", why }, { tries: DRUMMING.waitAfter })).toBe("Listen! Then the light will wait for you.");
    expect(words({ type: "ask", round: 1, first: false, again: false })).toBe("Here is a new one!");
    expect(words({ type: "ask", round: 1, first: false, again: true })).toBe("Listen once more!");
    expect(words({ type: "ask", round: 1, first: false, again: true }, { tries: DRUMMING.waitAfter })).toBe("Listen! Then the light will wait for you.");
  });

  it("has Griff say what a row being made still wants", () => {
    const words = (wants: DrumWant) => said({ game: "drumming", event: { type: "remind", wants } }, { id: "drumming", state: startDrumming(3, 3, 0) });
    expect(words("beat")).toBe("Tap a ring to make it a beat!");
    expect(words("rest")).toBe("Tap a flower to make it a rest!");
    expect(words("play")).toBe("Now press Play, to hear your row!");
  });
});
