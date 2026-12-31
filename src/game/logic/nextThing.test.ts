import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { npcDialog } from "./dialogs";
import { MINIGAMES } from "./minigames";
import { helloLine, isUnderWay, nextThing } from "./nextThing";
import { collectStar, completePuzzleRound, copyTune, createProgress, findLittleOne, startMission, type Progress, type PuzzleId } from "./progression";

const forest = getWorld("forest");
const here = forest.spawn;
const withStars = (count: number, progress = createProgress()) => forest.stars.slice(0, count).reduce((p, { id }) => collectStar(p, id), progress);
const next = (progress: Progress) => nextThing(progress, "forest", here);

describe("the next thing to do", () => {
  it("is the little ones who are being looked for, whatever else there is to do", () => {
    const looking = startMission(withStars(2), "forest");
    expect(next(looking)!.line).toBe("Three ducklings are still hiding.");
    const one = findLittleOne(looking, "pip");
    expect(next(one)!.line).toBe("Two ducklings are still hiding.");
    const { littleOnes } = forest.mission;
    expect(littleOnes.slice(1).some(({ x, z }) => x === next(one)!.at.x && z === next(one)!.at.z)).toBe(true);
    const two = findLittleOne(one, "pop");
    expect(next(two)!.line).toBe("One duckling is still hiding.");
    const all = next(findLittleOne(two, "puddle"))!;
    expect(all.line).toBe("Now bring them all home to Dottie.");
    expect(all.at).toMatchObject({ x: forest.npc("dottie").x });
  });

  it("is the nearest of its kind, from where Milo begins", () => {
    const far = ({ x, z }: { x: number; z: number }) => Math.hypot(x - here.x, z - here.z);
    const star = next(createProgress())!.at;
    expect(far(star)).toBe(Math.min(...forest.stars.map(far)));
    const duckling = next(startMission(createProgress(), "forest"))!.at;
    expect(far(duckling)).toBe(Math.min(...forest.mission.littleOnes.map(far)));
  });

  it("goes on through the sticker book until everything is done", () => {
    let progress = withStars(9);
    expect(next(progress)).toMatchObject({ goal: "stars", line: "One star is still hiding.", at: { x: forest.stars[9].x } });
    progress = withStars(10, progress);
    expect(next(progress)).toMatchObject({ goal: "rescue", line: "Dottie needs your help." });
    progress = { ...progress, forest: { ...progress.forest, mission: "complete", found: ["pip", "pop", "puddle"] } };
    expect(next(progress)).toMatchObject({ goal: "colors", line: "Olive wants to play with you.", at: { x: forest.npc("olive").x } });
    progress = completePuzzleRound(progress, "colors", 1);
    expect(next(progress)!.line).toBe("Olive has another round for you.");
    for (const puzzle of forest.puzzles) for (const round of [1, 2, 3]) progress = completePuzzleRound(progress, puzzle, round);
    expect(next(progress)).toMatchObject({ goal: "hunt", line: "Five gems are still hiding." });
    progress = { ...progress, forest: { ...progress.forest, treasures: forest.hunt!.items.map(({ id }) => id) } };
    expect(next(progress)).toMatchObject({ goal: "job", line: "Six flower beds are thirsty. Can you water them?" });
    progress = { ...progress, forest: { ...progress.forest, jobs: forest.job.spots.slice(1).map(({ id }) => id) } };
    expect(next(progress)).toMatchObject({ line: "One more place needs your help.", at: { x: forest.job.spots[0].x } });
    progress = { ...progress, forest: { ...progress.forest, jobs: forest.job.spots.map(({ id }) => id) } };
    expect(next(progress)).toMatchObject({ goal: "tunes", line: "The music box has a tune for you." });
    for (const round of [0, 1, 2]) progress = copyTune(progress, "forest", round);
    expect(next(progress)).toBeNull();
    expect(helloLine(progress, "forest")).toBe("Hello again! What shall we play today?");
  });

  it.each(WORLD_IDS)("is one short sentence or two, and somewhere, on %s", (world) => {
    const thing = nextThing(startMission(createProgress(), world), world, getWorld(world).spawn)!;
    expect(thing.line).toMatch(/^(Three|Five) [a-z ]+ are still hiding\.$/);
    expect(Number.isFinite(thing.at.x + thing.at.z)).toBe(true);
  });
});

describe("the hello", () => {
  it("tells a newcomer what to do there, and who comes back one next thing", () => {
    expect(helloLine(createProgress(), "forest")).toContain("Welcome to Rainbow Forest!");
    // With a keyboard a newcomer hears of the key, not of a button that is not there.
    expect(helloLine(createProgress(), "reef", false)).toContain("Hold Space to swim up.");
    expect(helloLine(createProgress(), "reef")).not.toContain("Space");
    expect(helloLine(startMission(createProgress(), "forest"), "forest")).toBe("Hello again! Three ducklings are still hiding.");
  });
});

describe("a friend whose game is under way", () => {
  const games = Object.values(MINIGAMES).map(({ id, host }) => [id, host] as const);
  const begun = (id: PuzzleId) => new Set([id]);

  it.each(games)("does not explain %s all over again", (id, host) => {
    const fresh = createProgress();
    const whole = npcDialog(host, fresh);
    expect(whole.lines.length).toBeGreaterThan(1);
    expect(npcDialog(host, fresh, begun(id)).lines).toEqual(["Welcome back! Shall we go on?"]);
    const one = completePuzzleRound(fresh, id, 1);
    expect(npcDialog(host, one).lines).toEqual(["Welcome back! Shall we go on?"]);
    expect(npcDialog(host, one, begun(id)).lines).toEqual(["On to round two!"]);
    const two = completePuzzleRound(one, id, 2);
    expect(npcDialog(host, two, begun(id))).toMatchObject({ lines: ["On to round three!"], actionLabel: "Let's play!", action: whole.action });
    const done = completePuzzleRound(two, id, 3);
    expect(npcDialog(host, done, begun(id))).toEqual(npcDialog(host, done));
    expect(npcDialog(host, done).actionLabel).toBe("Play again!");
    expect([fresh, one, two, done].map((progress) => isUnderWay(progress, id, true))).toEqual([true, true, true, false]);
  });
});
