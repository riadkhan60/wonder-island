import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import type { BannersState } from "@/game/logic/rhymeBanners";
import { libraryNext, type LibraryState } from "@/game/logic/castleLibrary";
import type { LettersState } from "@/game/logic/moatLetters";
import type { TapestryState } from "@/game/logic/storyTapestry";
import { STORIES, storyPictures, type StoryLength } from "@/game/logic/storyWords";
import { LIBRARY_SITE, HALL_SITE } from "@/game/world/castle/sites";
import { DRAGONETS, GEMS, NPCS, STARS, STEPPING_STONES, standingRounds, supportHeight } from "@/game/world/castle/layout";
import { bounds, corners, paintedIn } from "@/test/models";
import { WORD_GAMES, playWords, type WordMood } from "@/test/castleWordGames";
import type { Point3 } from "@/game/world/types";
import { newShot } from "../peaks/shots";
import { Leap, TAP_BOARDS, isWordGame, mostThings, miloAt, lineShown, sightsOf, tappedPlace, wordShot, wordThings, type Thing, type WordGame } from "./castleKit";
import { LANDMARK_PIECES } from "./landmarks";
import { CLOTH } from "./palette";
import { buildStage, stageOf } from "./stages";
import { buildLook, type Look } from "./wordModels";

/** The sizes a child plays at, in pixels. */
const SCREENS = [[1280, 720], [1920, 1080], [1024, 768], [768, 1024], [844, 390], [640, 360], [390, 664], [375, 553], [360, 640], [320, 568]] as const;
/** The lowest screen of all, on which only a story has all the room it needs: the other games go on a little way under their card. */
const LOWEST = [320, 480] as const;
const IDS = ["spelling", "rhyming", "telling", "shelving"] as const;
const gameOf = (id: string, state: unknown) => ({ id, state }) as WordGame;

/** Every state there is in some plays of a game: by a child who is right, one who is muddled and one who waits. */
function states(id: (typeof IDS)[number], round: number, seeds: readonly number[] = [1, 2, 3], moods: readonly WordMood[] = ["deft", "muddled", "quiet"]): WordGame[] {
  const play = WORD_GAMES.find((g) => g.id === id)!;
  const all: WordGame[] = [];
  for (const seed of seeds)
    for (const mood of moods) {
      const recorder = { ...play, tick: (state: never, now: number) => {
        const step = play.tick(state, now);
        all.push(gameOf(id, step.state));
        return step;
      } } as typeof play;
      playWords(recorder, round, seed, mood, { fps: 12 });
    }
  return all;
}
const rounds = IDS.flatMap((id) => [1, 2, 3].map((round) => [id, round, states(id, round)] as const));

const built = new Map<Look, THREE.Box3>();
const boxOf = (look: Look) => {
  if (!built.has(look)) built.set(look, bounds(corners(buildLook(look))));
  return built.get(look)!;
};
/** Where the corners of a thing are in the world. */
function cornersOf(thing: Thing): THREE.Vector3[] {
  const { min, max } = boxOf(thing.look);
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(thing.tip ?? 0, thing.yaw ?? 0, thing.lean ?? 0, "YXZ"));
  return [min.x, max.x].flatMap((x) => [min.y, max.y].map((y) => new THREE.Vector3(x, y, max.z).multiplyScalar(thing.size ?? 1).applyQuaternion(turn).add(new THREE.Vector3(thing.x, thing.y, thing.z))));
}
/** Where a point is on the screen: from −1 to 1, to the right and up. */
function onScreen(game: WordGame, [width, height]: readonly [number, number]) {
  const shot = wordShot(game, width, height, newShot());
  const camera = new THREE.PerspectiveCamera(viewAngle(width / height), width / height, 0.1, 400);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return { shot, camera, at: (p: THREE.Vector3) => p.clone().project(camera) };
}
const played = (thing: Thing) => thing.look !== "pointer" && !thing.look.startsWith("halo");

/**
 * How far down from the top of the screen the card with the question reaches, and how far up from the bottom the
 * buttons do, in pixels, on each screen: measured in the running game (tools/play/scenarios/games-fit.js, PARTS=1).
 * On a computer the card of keys is under the buttons, which is the higher of the two there.
 */
const MEASURED: Readonly<Record<string, Readonly<Record<"spelling" | "rhyming" | "verse" | "telling" | "told" | "shelving" | "gap", readonly [number, number]>>>> = {
  "1280×720": { spelling: [269, 175], rhyming: [269, 214], verse: [237, 160], telling: [242, 186], told: [237, 160], shelving: [273, 150], gap: [273, 170] },
  "1920×1080": { spelling: [269, 175], rhyming: [269, 214], verse: [237, 160], telling: [242, 186], told: [237, 160], shelving: [273, 150], gap: [273, 170] },
  "1024×768": { spelling: [269, 175], rhyming: [269, 214], verse: [237, 160], telling: [242, 186], told: [237, 160], shelving: [273, 150], gap: [273, 170] },
  "768×1024": { spelling: [347, 118], rhyming: [347, 157], verse: [316, 103], telling: [320, 223], told: [613, 103], shelving: [382, 93], gap: [382, 180] },
  "844×390": { spelling: [144, 100], rhyming: [144, 100], verse: [144, 93], telling: [144, 104], told: [144, 93], shelving: [169, 84], gap: [169, 98] },
  "640×360": { spelling: [144, 94], rhyming: [144, 94], verse: [168, 93], telling: [144, 100], told: [144, 93], shelving: [164, 84], gap: [164, 98] },
  "390×664": { spelling: [253, 104], rhyming: [253, 197], verse: [290, 103], telling: [258, 223], told: [383, 103], shelving: [264, 179], gap: [264, 180] },
  "375×553": { spelling: [253, 101], rhyming: [253, 152], verse: [271, 89], telling: [225, 181], told: [328, 89], shelving: [262, 149], gap: [262, 156] },
  "360×640": { spelling: [253, 98], rhyming: [253, 188], verse: [315, 103], telling: [258, 223], told: [394, 103], shelving: [269, 179], gap: [260, 180] },
  "320×480": { spelling: [277, 90], rhyming: [243, 152], verse: [295, 89], telling: [225, 181], told: [285, 89], shelving: [238, 149], gap: [230, 145] },
  "320×568": { spelling: [285, 90], rhyming: [253, 152], verse: [315, 89], telling: [267, 181], told: [347, 89], shelving: [263, 149], gap: [255, 161] },
};
/** What is seen of a game's pieces on a screen. */
const thingsOn = (game: WordGame, [width, height]: readonly [number, number]) => wordThings(game, false, lineShown(width, height));
/** Where the card ends and where the buttons begin on a screen, from −1 at the bottom to 1 at the top. */
function clearBand(game: WordGame, [width, height]: readonly [number, number]): { top: number; bottom: number } {
  const rest = game.state.phase === "rest";
  const kind = game.id === "rhyming" && rest ? "verse" : game.id === "telling" && rest ? "told" : game.id === "shelving" && game.state.task === "gap" ? "gap" : game.id;
  const [card, buttons] = MEASURED[`${width}×${height}`][kind];
  return { top: 1 - (2 * card) / height, bottom: (2 * buttons) / height - 1 };
}

describe("what the castle's word games are played with", () => {
  it("knows its own games", () => {
    for (const id of IDS) expect(isWordGame(gameOf(id, {}))).toBe(true);
    for (const id of ["galloping", "reading", "paying"]) expect(isWordGame(gameOf(id, {}))).toBe(false);
  });

  it("is all there at every moment, each thing once, with a place and a model", () => {
    for (const [id, round, all] of rounds) {
      const looks = new Set<Look>();
      for (const game of all) {
        const things = wordThings(game);
        expect(new Set(things.map((t) => t.key)).size, `${id} ${round}`).toBe(things.length);
        expect(things.length, `${id} ${round}`).toBeLessThanOrEqual(mostThings);
        for (const t of things) {
          looks.add(t.look);
          for (const v of [t.x, t.y, t.z, t.yaw ?? 0, t.tip ?? 0, t.lean ?? 0, t.size ?? 1]) if (!Number.isFinite(v)) throw new Error(`${id} ${round}: ${t.key} is nowhere`);
        }
      }
      for (const look of looks) expect(boxOf(look).isEmpty(), look).toBe(false);
    }
  }, 60_000);

  it("shows the letters of the row, the four to choose from, the pictures and the books in the order of the buttons", () => {
    for (const [id, round, all] of rounds) {
      for (const game of all.filter((g) => g.state.phase === "play").filter((_, i) => i % 40 === 0)) {
        const { at } = onScreen(game, [1280, 720]);
        const choice = wordThings(game).filter((t) => t.place !== undefined && played(t));
        const order = [...choice].sort((a, b) => a.place! - b.place!).map((t) => at(new THREE.Vector3(t.x, t.y, t.z)));
        expect(order.length, `${id} ${round}`).toBeGreaterThan(0);
        for (let i = 1; i < order.length; i++) {
          // On the stones the first of a row is the furthest up the screen; everywhere else the first is the furthest left.
          if (id === "spelling") expect(order[i].y, `${id} ${round}`).toBeLessThan(order[i - 1].y - 0.05);
          else expect(order[i].x, `${id} ${round}`).toBeGreaterThan(order[i - 1].x + 0.05);
        }
      }
    }
  }, 60_000);

  it("hangs a story from left to right in the order it happens, and brings each picture forward, bigger, as it is told", () => {
    for (const round of [1, 2, 3]) {
      const told = new Set<string>();
      for (const game of states("telling", round, [2, 5], ["deft"])) {
        const state = game.state as TapestryState;
        const hung = wordThings(game).filter((t) => t.look.startsWith("tale:") && t.place === undefined);
        expect(hung).toHaveLength(state.hung);
        // The tapestry's places by the picture that belongs in each.
        const at = (picture: number) => hung.find((t) => t.key.endsWith(`-${picture}`))!;
        for (let i = 1; i < hung.length; i++) expect(at(i).x).toBeGreaterThan(at(i - 1).x + 2);
        if (state.phase === "play" || state.telling === 0) continue;
        const big = hung.filter((t) => (t.size ?? 1) > 1.1);
        if (state.phase !== "done") expect(big.map((t) => t.key)).toEqual([at(state.telling - 1).key]);
        for (const t of big) {
          expect(t.z).toBeGreaterThan(Math.max(...hung.filter((h) => h !== t).map((h) => h.z)) + 0.4);
          expect(Number(t.look.split(":")[2])).toBe(storyPictures(STORIES.find((one) => one.id === state.story)!, state.laid.length as StoryLength)[state.telling - 1]);
          told.add(t.key);
        }
      }
      expect(told.size).toBeGreaterThanOrEqual(round + 2);
    }
  });

  it("shows a gap on the shelf in the middle between two books, or beside the first and the last", () => {
    const seen = new Set<number>();
    for (const game of states("shelving", 2, [1, 2, 3], ["muddled"]).filter((g) => g.state.phase === "play")) {
      const state = game.state as LibraryState;
      const things = wordThings(game);
      const books = state.shelf.map((book) => things.find((t) => t.look === `book:${book}` && t.place === undefined)!.x);
      const each = books[1] - books[0];
      const gaps = [books[0] - each / 2, ...books.map((x) => x + each / 2)];
      expect(things.find((t) => t.look === "halo:gap")!.x).toBeCloseTo(gaps[state.pick], 5);
      // The book itself is under the same gap, and so is the arrow over the right one.
      expect(things.find((t) => t.look === `book:${state.trolley[0]}`)!.x).toBeCloseTo(gaps[state.pick], 5);
      const arrow = things.find((t) => t.look === "pointer");
      if (arrow) expect(arrow.x).toBeCloseTo(gaps[libraryNext(state)!], 5);
      seen.add(state.pick);
    }
    expect(seen.size).toBeGreaterThan(2);
  });

  it("has a thing shake its head for a moment when it does not belong, and no other, and hang still again after", () => {
    for (const [id, round] of [["rhyming", 1], ["rhyming", 2], ["rhyming", 3], ["telling", 2], ["shelving", 1], ["shelving", 2]] as const) {
      let shaken = 0;
      for (const game of states(id, round, [1, 2], ["muddled"]).filter((g) => g.state.phase === "play")) {
        const { shook, played: now } = game.state as BannersState;
        const things = wordThings(game).filter((t) => t.place !== undefined && played(t));
        for (const t of things) {
          const own = shook?.place === t.place && now - shook!.at < 0.8;
          // While the odd one out is looked for nothing sways of itself before the turn is done.
          if (!own) expect(Math.abs(t.lean ?? 0), `${id} ${round} ${t.key}`).toBeLessThan(0.001);
          else {
            expect(Math.abs(t.lean ?? 0)).toBeLessThan(0.2);
            if (Math.abs(t.lean ?? 0) > 0.05) shaken++;
          }
        }
      }
      expect(shaken, `${id} ${round}`).toBeGreaterThan(3);
    }
  });

  it("reads from left to right on the moat, and the word stands together when it is spelled", () => {
    for (const round of [1, 2, 3])
      for (const game of states("spelling", round, [4], ["deft"])) {
        const state = game.state as LettersState;
        const parts = wordThings(game).filter((t) => t.key.startsWith("part-"));
        const { at } = onScreen(game, [1280, 720]);
        const across = parts.map((t) => at(new THREE.Vector3(t.x, t.y, t.z)).x);
        expect([...across].sort((a, b) => a - b)).toEqual(across);
        const stones = STEPPING_STONES.map((s) => at(new THREE.Vector3(s.x, 0.35, s.z)).x);
        expect(Math.max(...stones.slice(0, 3))).toBeLessThan(Math.min(...stones.slice(3, 6)));
        expect(Math.max(...stones.slice(3, 6))).toBeLessThan(Math.min(...stones.slice(6)));
        // Only what he has stepped on is written on the board; in the last round the first and the last stand there from the start.
        const shown = parts.map((t) => t.look.slice(5));
        if (state.phase !== "play") expect(shown.join("")).toBe(state.word);
        else expect(shown).toEqual(state.parts.filter((_, i) => i < state.across || (state.round === 3 && i !== 1)));
      }
  }, 60_000);

  it("points out what is right, and only once the help has lit up", () => {
    for (const [id, round, all] of rounds) {
      let helped = 0;
      const play = WORD_GAMES.find((g) => g.id === id)!;
      for (const game of all) {
        const things = wordThings(game);
        const arrow = things.find((t) => t.look === "pointer");
        const next = game.state.phase === "play" && game.state.lit ? play.next(game.state as never) : null;
        expect(arrow === undefined, `${id} ${round}`).toBe(next === null);
        if (!arrow) continue;
        helped++;
        expect(arrow.place, `${id} ${round}`).toBe(next);
        const right = things.find((t) => t.place === next && played(t));
        // Over the thing itself; and where a book looks for its gap, over the gap.
        const gap = id === "shelving" && round === 2;
        if (right) expect(Math.hypot(arrow.x - right.x, gap ? 0 : arrow.z - right.z), `${id} ${round}`).toBeLessThan(0.7);
      }
      expect(helped, `${id} ${round}`).toBeGreaterThan(0);
    }
  }, 60_000);

  it("marks the one that is picked out with the keys, and none when a finger does the choosing", () => {
    for (const [, , all] of rounds)
      for (const game of all.filter((_, i) => i % 23 === 0)) {
        const halos = wordThings(game, true).filter((t) => t.look.startsWith("halo") && t.key === "picked");
        // No picture is picked out until the child does it.
        const none = game.state.phase !== "play" || (game.id === "telling" && game.state.chosen === null);
        expect(halos.length).toBe(none ? 0 : 1);
        if (halos.length) expect(halos[0].place).toBe(game.state.pick);
        // A picture is read before it is hung, and one more book looks for its gap: there the one picked out is always to be seen.
        const always = game.id === "telling" || (game.id === "shelving" && game.state.task === "gap");
        if (!always) expect(wordThings(game, false).filter((t) => t.key === "picked")).toEqual([]);
      }
  });

  it("keeps the gold ring round the stone that is picked out, also when that stone dips", () => {
    let dipped = 0;
    for (const game of states("spelling", 1, [1, 2], ["muddled"])) {
      const things = wordThings(game, true);
      const ring = things.find((t) => t.key === "picked");
      const plate = things.find((t) => t.place === ring?.place && t.look.startsWith("stone"));
      if (!ring || !plate) continue;
      expect(plate.y - ring.y).toBeGreaterThan(0.005);
      expect(plate.y - ring.y).toBeLessThan(0.05);
      if (plate.y < 0.3) dipped++;
    }
    expect(dipped).toBeGreaterThan(0);
  });

  it("hangs what rhymes beside the tower, and never says by its place which it was", () => {
    for (const game of states("rhyming", 1, [1, 2, 3, 4], ["deft"])) {
      const state = game.state as BannersState;
      const things = wordThings(game);
      const line = things.filter((t) => t.key.startsWith("offer-") && t.place !== undefined);
      expect(line.length).toBe(state.phase === "play" ? 4 - state.done.length : 4 - state.done.length);
      expect(new Set(line.map((t) => t.y.toFixed(3))).size).toBeLessThanOrEqual(1);
      expect(things.some((t) => t.look === `banner:${state.word}`)).toBe(true);
    }
  });
});

describe("a word made with a new letter", () => {
  it("hangs once: the newest on the tower, and those before it on the poles", () => {
    for (const game of states("rhyming", 3, [1, 2, 3], ["deft"])) {
      const state = game.state as BannersState;
      const banners = wordThings(game).filter((t) => t.look.startsWith("banner:"));
      const words = banners.map((t) => t.look.slice(7));
      expect(words).toEqual([state.word, ...state.was]);
      expect(new Set(words).size).toBe(words.length);
      expect(new Set(banners.map((t) => `${t.x} ${t.z}`)).size).toBe(banners.length);
      expect(banners[0].y).toBeGreaterThan(Math.max(0, ...banners.slice(1).map((t) => t.y)));
      // It comes from where its letter hung.
      if (state.was.length) expect(banners[0].from!.y).toBeLessThan(banners[0].y);
      // Every letter that has not been used yet is still on the line.
      expect(wordThings(game).filter((t) => t.look.startsWith("flag:"))).toHaveLength(4 - state.done.length);
    }
  });
});

describe("the camera at the word games", () => {
  it("shows everything a game is played with between the words above and the buttons below, on every screen", () => {
    for (const [id, round, all] of rounds)
      for (const screen of SCREENS) {
        const game = all.find((g) => g.state.phase === "play")!;
        const { at, shot } = onScreen(game, screen);
        const { top, bottom } = clearBand(game, screen);
        for (const thing of thingsOn(game, screen).filter(played))
          for (const corner of cornersOf(thing)) {
            const p = at(corner);
            const where = `${id} ${round} at ${screen.join("×")}: ${thing.key} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
            expect(Math.abs(p.x), where).toBeLessThan(1);
            expect(p.y, where).toBeLessThan(top);
            expect(p.y, where).toBeGreaterThan(bottom);
          }
        // It stands over the ground, and not inside anything.
        expect(shot.y, `${id} at ${screen}`).toBeGreaterThan(supportHeight(shot.x, shot.z) + 0.8);
        for (const thing of standingRounds()) if (shot.y < 5.2) expect(Math.hypot(shot.x - thing.x, shot.z - thing.z), `${id} at ${screen}`).toBeGreaterThan(thing.reach + 0.3);
      }
  }, 60_000);

  it("shows the whole story bigger while it is told, every picture under the card with its sentence", () => {
    for (const [id, round, all] of rounds.filter(([id]) => id === "telling"))
      for (const screen of [...SCREENS, LOWEST]) {
        const [before, told] = [all.find((g) => g.state.phase === "play")!, all.filter((g) => g.id === "telling" && g.state.phase === "rest" && g.state.telling > 0).pop()!];
        const wide = (game: WordGame) => {
          const { at } = onScreen(game, screen);
          const across = thingsOn(game, screen).filter((t) => t.look.startsWith("tale")).map((t) => cornersOf(t).map((c) => at(c).x));
          return Math.max(...across.map((xs) => Math.max(...xs) - Math.min(...xs)));
        };
        const { at } = onScreen(told, screen);
        const { top, bottom } = clearBand(told, screen);
        for (const thing of thingsOn(told, screen).filter(played))
          for (const corner of cornersOf(thing)) {
            const p = at(corner);
            const where = `${id} ${round} at ${screen.join("×")}: ${thing.key}`;
            expect(Math.abs(p.x), where).toBeLessThan(1);
            expect(p.y, where).toBeLessThan(top);
            expect(p.y, where).toBeGreaterThan(bottom);
          }
        expect(wide(told), `${round} at ${screen.join("×")}`).toBeGreaterThan(wide(before) * 1.05);
        // On a phone it has the whole width of the screen, or all the height there is: Milo, who listens at the side, need not be seen.
        if (screen === LOWEST || lineShown(screen[0], screen[1])) continue;
        const tales = thingsOn(told, screen).filter((t) => t.look.startsWith("tale")).flatMap((t) => cornersOf(t).map(at));
        const [xs, ys] = [tales.map((p) => p.x), tales.map((p) => p.y)];
        const [across, up] = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / (top - bottom)];
        expect(Math.max(across, up), `${round} at ${screen.join("×")}: ${across.toFixed(2)} of the width, ${up.toFixed(2)} of the height`).toBeGreaterThan(0.78);
      }
  });

  it("has the arrow of the help in the same clear band, whichever thing it points at, and never over the word on a book", () => {
    const pointed = new Set<string>();
    for (const [id, round] of rounds)
      for (const game of states(id, round, [1, 2, 3, 4, 5, 6], ["muddled", "quiet"])) {
        const things = wordThings(game);
        const arrow = things.find((t) => t.look === "pointer");
        if (!arrow || pointed.has(`${id} ${round} ${arrow.place}`)) continue;
        pointed.add(`${id} ${round} ${arrow.place}`);
        for (const screen of SCREENS) {
          const { camera, at } = onScreen(game, screen);
          // Its tail may go up behind the card for a moment; its point never does.
          const top = clearBand(game, screen).top + 60 / screen[1];
          // It faces the camera, and is seen at its highest when it nods.
          const { min, max } = boxOf("pointer");
          const seen = [[min.x, max.y], [max.x, max.y], [min.x, min.y]].map(([x, y]) => at(new THREE.Vector3(x, y, 0).multiplyScalar(arrow.size ?? 1).applyQuaternion(camera.quaternion).add(new THREE.Vector3(arrow.x, arrow.y + 0.11, arrow.z))));
          const where = `${id} ${round} place ${arrow.place} at ${screen.join("×")}`;
          expect(seen[0].y, where).toBeLessThan(top);
          for (const p of seen) expect(Math.abs(p.x), where).toBeLessThan(1);
          // On the shelf it comes down between two books, and their words stay free.
          for (const thing of things.filter((t) => t.look.startsWith("book"))) {
            const ink = bounds(paintedIn(buildLook(thing.look), CLOTH.ink));
            const word = [ink.min.x, ink.max.x].flatMap((x) => [ink.min.y, ink.max.y].map((y) => at(new THREE.Vector3(x, y, ink.max.z).multiplyScalar(thing.size ?? 1).add(new THREE.Vector3(thing.x, thing.y, thing.z)))));
            const [over, under] = [seen, word].map((points) => new THREE.Box2().setFromPoints(points.map((p) => new THREE.Vector2(p.x, p.y))));
            expect(over.intersectsBox(under), `${where}: over ${thing.look}`).toBe(false);
          }
        }
      }
    // Every place of every game has been pointed at in one round or another.
    for (const id of IDS) expect([...pointed].filter((p) => p.startsWith(id)).length, id).toBeGreaterThan(3);
  }, 60_000);

  it("sees everything there is to read, whole: no wall, flag, star or friend stands before it", () => {
    const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const stands = Object.values(LANDMARK_PIECES).map((build) => new THREE.Mesh(build(), solid));
    /** Whatever is there to be met or gathered: how far it reaches to the side, and how high, a star with its beam of light. */
    const about = [
      ...STARS.map((s) => ({ ...s, wide: 0.55, high: 9 })),
      ...GEMS.map((g) => ({ ...g, wide: 0.5, high: 9 })),
      ...DRAGONETS.map((d) => ({ ...d, wide: 0.6, high: 1.6 })),
      ...NPCS.map((n) => ({ ...n, wide: 0.9, high: 2.6 })),
    ];
    const faults = new Set<string>();
    for (const [id, round, all] of rounds)
      for (const screen of id === "telling" ? SCREENS : [[1280, 720], [844, 390], [390, 664]] as const) {
        // Early in a turn, late in it, and while what was done is looked at: a story from its name to its last picture.
        const rest = all.filter((g) => g.state.phase === "rest");
        for (const game of [all[0], all.find((g) => g.state.phase === "play" && g.state.lit)!, rest[0], ...(id === "telling" ? [rest[rest.length - 1]] : [])]) {
          const { camera, at } = onScreen(game, screen);
          const eye = camera.position;
          const stage = new THREE.Mesh(buildStage(stageOf(game, lineShown(screen[0], screen[1]))), solid);
          const ray = new THREE.Raycaster();
          for (const thing of thingsOn(game, screen).filter(played)) {
            const middle = cornersOf(thing).reduce((sum, c) => sum.add(c.multiplyScalar(1 / 4)), new THREE.Vector3());
            for (const corner of cornersOf(thing)) {
              // A little inside its edge, and a little before it.
              const aim = corner.lerp(middle, 0.14);
              const far = aim.distanceTo(eye);
              ray.set(eye, aim.clone().sub(eye).normalize());
              ray.far = far - 0.12;
              const hit = ray.intersectObjects([...stands, stage])[0];
              if (hit) faults.add(`${id} ${round} at ${screen.join("×")}: something at ${hit.point.toArray().map((v) => v.toFixed(1))} stands before ${thing.key}`);
            }
            const box = new THREE.Box2().setFromPoints(cornersOf(thing).map((c) => at(c)).map((p) => new THREE.Vector2(p.x, p.y)));
            for (const { id: name, x, y, z, wide, high } of about) {
              if (Math.hypot(x - eye.x, z - eye.z) > Math.hypot(middle.x - eye.x, middle.z - eye.z) + 0.5) continue;
              // As much of it as is before the camera, from its foot to its top, piece by piece: a camera that looks up sees a beam of light lean.
              const seen = Array.from({ length: 19 }, (_, i) => new THREE.Vector3(x, y + (i / 18) * high, z)).filter((p) => p.clone().applyMatrix4(camera.matrixWorldInverse).z < -0.5);
              const across = seen.map((p) => [-wide, wide].map((k) => at(p.clone().add(new THREE.Vector3(k, 0, 0).applyQuaternion(camera.quaternion)))).map((q) => new THREE.Vector2(q.x, q.y)));
              if (across.some((piece, i) => new THREE.Box2().setFromPoints([...piece, ...(across[i + 1] ?? [])]).intersectsBox(box))) faults.add(`${id} ${round} at ${screen.join("×")}: ${name} stands before ${thing.key}`);
            }
          }
        }
      }
    expect([...faults].slice(0, 12)).toEqual([]);
  }, 60_000);

  it("has no two things to be read one before the other", () => {
    for (const [id, round, all] of rounds) {
      // The letters stand on their board on the far bank, and those of the moat on their stones.
      if (id === "spelling") continue;
      for (const screen of SCREENS)
        for (const game of [all[0], all.find((g) => g.state.phase === "play" && g.state.lit)!, all.filter((g) => g.state.phase === "play").pop()!]) {
          const { at } = onScreen(game, screen);
          // One that shakes its head may brush the next for a moment.
          const boxes = thingsOn(game, screen)
            .filter((t) => played(t) && Math.abs(t.lean ?? 0) < 0.06)
            .map((t) => [t.key, new THREE.Box2().setFromPoints(cornersOf(t).map((c) => at(c)).map((p) => new THREE.Vector2(p.x, p.y))).expandByScalar(-0.006)] as const);
          boxes.forEach(([a, one], i) => boxes.slice(i + 1).forEach(([b, other]) => expect(one.intersectsBox(other), `${id} ${round} at ${screen.join("×")}: ${a} and ${b}`).toBe(false)));
        }
    }
  });

  it("has Milo in the picture on a wide screen, and nothing behind his ears that has to be read", () => {
    for (const [id, round, all] of rounds)
      for (const screen of SCREENS.filter(([w, h]) => w > h)) {
        for (const game of all.filter((_, i) => i % 60 === 0)) {
          // While a story is told on a phone, its pictures have the screen to themselves.
          if (id === "telling" && game.state.phase !== "play" && !lineShown(screen[0], screen[1])) continue;
          const { at, camera } = onScreen(game, screen);
          const milo = miloAt(game);
          const [feet, head] = [0, 1.35].map((up) => at(new THREE.Vector3(milo.x, milo.y + up, milo.z)));
          for (const p of [feet, head]) expect(Math.max(Math.abs(p.x), Math.abs(p.y)), `${id} ${round} at ${screen}`).toBeLessThan(1);
          if (id === "spelling") continue;
          const wide = 0.5 / (camera.position.distanceTo(new THREE.Vector3(milo.x, milo.y, milo.z)) * Math.tan((viewAngle(screen[0] / screen[1]) * Math.PI) / 360) * (screen[0] / screen[1]));
          for (const thing of thingsOn(game, screen).filter(played)) {
            const box = new THREE.Box2().setFromPoints(cornersOf(thing).map((c) => at(c)).map((p) => new THREE.Vector2(p.x, p.y)));
            const behind = box.max.x > feet.x - wide && box.min.x < feet.x + wide && box.min.y < head.y && box.max.y > feet.y;
            expect(behind, `${id} ${round} at ${screen}: ${thing.key}`).toBe(false);
          }
        }
      }
  }, 60_000);

  it("stands still for a whole turn", () => {
    for (const [id, , all] of rounds) {
      let last: { key: string; shot: ReturnType<typeof newShot> } | null = null;
      for (const game of all) {
        const shot = wordShot(game, 1280, 720, newShot());
        const key = `${game.state.seed} ${game.state.right}`;
        if (last && last.key === key && game.state.phase === "play") expect(Math.hypot(shot.x - last.shot.x, shot.y - last.shot.y, shot.z - last.shot.z), id).toBeLessThan(1e-6);
        last = game.state.phase === "play" ? { key, shot } : null;
      }
    }
  });
});

describe("Milo at the word games", () => {
  it("stands on firm ground, clear of what stands there", () => {
    for (const [id, round, all] of rounds) {
      if (id === "spelling") continue;
      const milo = miloAt(all[0]);
      expect(milo.y, id).toBeCloseTo(supportHeight(milo.x, milo.z), 3);
      for (const thing of standingRounds()) expect(Math.hypot(milo.x - thing.x, milo.z - thing.z), `${id} ${round}`).toBeGreaterThan(thing.reach + 0.38);
    }
    const [hall, library] = ["telling", "shelving"].map((id) => miloAt(states(id as "telling", 1, [1], ["deft"])[0]));
    expect(Math.abs(hall.x - HALL_SITE.x)).toBeLessThan(HALL_SITE.halfX - 0.8);
    expect(Math.hypot(library.x - LIBRARY_SITE.x, library.z - LIBRARY_SITE.z)).toBeLessThan(LIBRARY_SITE.radius - 1);
  });

  it("hops from stone to stone over the moat, and back for the next word, never through the water and never all at once", () => {
    const play = WORD_GAMES.find((g) => g.id === "spelling")!;
    for (const round of [1, 2, 3])
      for (const mood of ["deft", "muddled", "quiet", "random"] as const) {
        const leap = new Leap();
        let before: Point3 | null = null;
        let far = 0;
        const step = 1 / 60;
        const recorder = { ...play, tick: (state: never, now: number) => {
          const next = play.tick(state, now);
          const milo = leap.follow(miloAt(gameOf("spelling", next.state)), step);
          if (before) expect(Math.hypot(milo.x - before.x, milo.y - before.y, milo.z - before.z), `${round} ${mood}`).toBeLessThan(45 * step);
          // Low down only over a stone or a bank.
          if (milo.x > -35.3 && milo.x < -27.2) {
            const over = STEPPING_STONES.some((s) => Math.hypot(s.x - milo.x, s.z - milo.z) < 0.85);
            expect(milo.y, `${round} ${mood} at ${milo.x}`).toBeGreaterThan(over ? 0.3 : 0.5);
          }
          far = Math.max(far, milo.x);
          before = milo;
          return next;
        } } as typeof play;
        playWords(recorder, round, 5, mood, { fps: 60, most: 60 });
        expect(far).toBeGreaterThan(-27);
      }
  }, 60_000);

  it("goes where the game has him by himself, and leaps only where the game jumps", () => {
    const leap = new Leap();
    const step = 1 / 60;
    const walk = (x: number) => leap.follow({ x, y: 1, z: 0 }, step);
    for (let i = 0; i <= 60; i++) expect(walk(i * 0.1)).toMatchObject({ x: i * 0.1, y: 1, z: 0, air: false });
    // All at once he is to be ten metres back: he is seen where he was, goes over there in an arc, and is there soon.
    const path = Array.from({ length: 40 }, () => walk(-4));
    expect(path[0].x).toBeCloseTo(6, 1);
    expect(Math.max(...path.map((p) => p.y))).toBeGreaterThan(2);
    path.reduce((a, b) => {
      expect(b.x).toBeLessThanOrEqual(a.x + 1e-9);
      return b;
    });
    expect(path[Math.ceil(Leap.time / step) + 1]).toMatchObject({ x: -4, y: 1, z: 0, air: false });
    // His feet are off the ground just as long: first he goes up, then down, and then he has only just landed.
    const down = path.findIndex((p) => !p.air);
    expect(down * step).toBeCloseTo(Leap.time, 1);
    expect(path[4].rising).toBeGreaterThan(1);
    expect(path[down - 4].rising).toBeLessThan(-1);
    expect(path[down].landed).toBeLessThan(2 * step);
    expect(path[39].landed).toBeGreaterThan(0.1);
    // Begun afresh he is simply there.
    leap.reset();
    expect(walk(50).x).toBe(50);
  });

  it("is in the air from hop to hop, and has his feet on something between them", () => {
    for (const round of [1, 3])
      for (const game of states("spelling", round, [6], ["deft"])) {
        const milo = miloAt(game);
        const stone = STEPPING_STONES.some((s) => Math.hypot(s.x - milo.x, s.z - milo.z) < 1e-6 && Math.abs(milo.y - s.y - s.height) < 1e-6);
        const bank = (milo.x < -36 || milo.x > -27) && Math.abs(milo.y - supportHeight(milo.x, milo.z)) < 1e-6;
        expect(milo.air, `${milo.x} ${milo.y}`).toBe(!stone && !bank);
      }
  });

  it("stands on the stone of the last letter he chose", () => {
    for (const game of states("spelling", 1, [7], ["muddled"])) {
      const state = game.state as LettersState;
      if (state.phase !== "play" || state.way.length === 0 || state.played - state.moved < 0.6) continue;
      const milo = miloAt(game);
      const stone = STEPPING_STONES[(state.way.length - 1) * 3 + state.way[state.way.length - 1]];
      expect(Math.hypot(milo.x - stone.x, milo.z - stone.z)).toBeLessThan(0.05);
    }
  });
});

describe("a finger on the thing itself", () => {
  it("presses what it lands on: the middle of each, and near its edges", () => {
    for (const [id, round, all] of rounds)
      for (const game of all.filter((g) => g.state.phase === "play").filter((_, i) => i % 40 === 0)) {
        for (const thing of wordThings(game).filter((t) => t.place !== undefined && played(t))) {
          if (id === "shelving" && round === 2) continue;
          const middle = cornersOf(thing).reduce((sum, c) => sum.add(c.multiplyScalar(1 / 4)), new THREE.Vector3());
          const place = id === "spelling" ? (game.state as LettersState).across * 3 + thing.place! : thing.place!;
          expect(tappedPlace(game, middle), `${id} ${round} ${thing.key}`).toBe(place);
        }
      }
  }, 60_000);

  it("knows a stone to its very edge, and the water between two for water", () => {
    const [game] = states("spelling", 1, [1], ["quiet"]);
    STEPPING_STONES.forEach((stone, i) => {
      for (let turn = 0; turn < 8; turn++) {
        const [dx, dz] = [Math.cos((turn * Math.PI) / 4) * stone.radius * 0.95, Math.sin((turn * Math.PI) / 4) * stone.radius * 0.95];
        expect(tappedPlace(game, { x: stone.x + dx, y: 0.4, z: stone.z + dz }), `stone ${i}`).toBe(i);
      }
      const across = STEPPING_STONES[i + 4];
      if (i % 3 < 2 && across) expect(tappedPlace(game, { x: (stone.x + across.x) / 2, y: 0.4, z: (stone.z + across.z) / 2 })).toBe(-1);
    });
  });

  it("finds the gap on the shelf, and nothing beside the board", () => {
    const [game] = states("shelving", 2, [3], ["quiet"]);
    const { x, y, z } = TAP_BOARDS.shelving;
    const gaps = [-3.2, -1.6, 0, 1.6, 3.2].map((across) => tappedPlace(game, { x: x + across, y, z }));
    expect(gaps).toEqual([0, 1, 2, 3, 4]);
    for (const id of IDS) {
      const board = TAP_BOARDS[id];
      const [one] = states(id, 1, [1], ["quiet"]);
      expect(tappedPlace(one, { x: board.x + 40, y: board.y, z: board.z + 40 }), id).toBe(-1);
    }
  });

  it("has every place on its board", () => {
    for (const [id, , all] of rounds) {
      const { x, y, z, yaw, tip, wide, high } = TAP_BOARDS[id];
      const back = new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, yaw, 0, "YXZ")).invert();
      for (const thing of wordThings(all[3]).filter((t) => t.place !== undefined && played(t))) {
        const p = new THREE.Vector3(thing.x - x, thing.y - y, thing.z - z).applyQuaternion(back);
        expect(Math.abs(p.x), id).toBeLessThan(wide / 2);
        expect(Math.abs(p.y), id).toBeLessThan(high / 2 + 0.01);
      }
    }
  });
});

describe("the sights of a game", () => {
  it("are all of what it can ever be played with in that round", () => {
    for (const [id, round, all] of rounds) {
      const { played: sights } = sightsOf(all[0]);
      const box = new THREE.Box3().setFromPoints(sights.map((p) => new THREE.Vector3(p.x, p.y, p.z))).expandByScalar(0.65);
      for (const game of all.filter((g) => g.state.phase === "play").filter((_, i) => i % 25 === 0))
        for (const thing of wordThings(game).filter(played)) for (const corner of cornersOf(thing)) expect(box.containsPoint(corner), `${id} ${round} ${thing.key} ${corner.toArray().map((v) => v.toFixed(1))}`).toBe(true);
    }
  });
});
