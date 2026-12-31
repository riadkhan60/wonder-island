import { describe, expect, it } from "vitest";
import { startActivity } from "@/game/logic/activities";
import { tickCastleActivity, type CastleActivity } from "@/game/logic/castleHub";
import { GAME_PARK, courseGround } from "@/game/logic/castleSite";
import { castleWords } from "@/game/logic/castleWords";
import { GALLOP, gallopGuide, startGallop } from "@/game/logic/gallopRace";
import { wrapYaw } from "@/game/logic/kart";
import { IDLE_REINS, PONY, standingPony, type PonyInput } from "@/game/logic/pony";
import { TRAIL, scout, trailTo } from "@/game/logic/ponyTrail";
import { ORDER_FENCES, ORDER_PLACES, startOrders, stepText, type OrderPlace, type OrderStep } from "@/game/logic/royalOrders";
import { MEADOW_FENCES } from "@/game/world/castle/layout";
import { COURSE_HALF, MEADOW } from "@/game/world/castle/sites";
import { COURSE, COURSE_LAP } from "@/game/world/castle/terrain";
import { nearestNear } from "@/game/world/track";
import { steerOn } from "@/test/castleGames";
import { reachedBy } from "@/test/castleGround";
import { wayGuide } from "./actionPad";
import { castleView } from "./castlePad";

const FPS = 20;
/** How far apart the places are that she is lost at. Whoever changes the ground, or how a way is found, tries many more of them by hand: `APART=5`, which takes some minutes. */
const APART = Number(process.env.APART ?? 20);
const LIMIT = APART < 20 ? 1_800_000 : 120_000;
type Ridden = Extract<CastleActivity, { id: "galloping" | "reading" }>;
type Hands = (game: Ridden) => PonyInput;
type Spot = { x: number; z: number };

/**
 * Leaning on a rein as a key or a button is leant on: all of it or nothing, to
 * the side that is still to be turned to, and as it was seen `late` seconds
 * ago. Where the way is right behind her, a child goes on turning as before.
 */
function leaning(late: number, fps = FPS): (turn: number) => number {
  const seen: number[] = [];
  return (turn) => {
    const last = seen[seen.length - 1];
    seen.push(Math.abs(turn) > 2.6 && last ? last : Math.abs(turn) > 0.35 ? -Math.sign(turn) : 0);
    return seen[Math.max(0, seen.length - 1 - Math.round(late * fps))];
  };
}
/** The hands of a child who holds Go and follows the arrow, or, where there is none any more, rides on to the course in front of them. */
function obeying(late: number): Hands {
  const lean = leaning(late);
  return (game) => {
    const { x, z, yaw } = game.state.pony.kart;
    const to = game.id === "galloping" ? gallopGuide(game.state) : MEADOW;
    const way = wayGuide(game)?.yaw ?? Math.atan2(to.x - x, to.z - z);
    return { ...IDLE_REINS, throttle: 1, steer: lean(wrapYaw(way - yaw)) };
  };
}
/** The hands of one who only ever holds Go. */
const holding: Hands = () => ({ ...IDLE_REINS, throttle: 1 });

/** Rides until she is `there`, for `most` seconds at the longest, and says whether she got there. The reins are taken up once the arrow is shown. */
function brought(game: Ridden, hands: Hands, there: (game: Ridden) => boolean, most: number): boolean {
  const from = game.state.time;
  let shown = false;
  for (let i = 1; i <= most * FPS; i++) {
    shown ||= wayGuide(game) !== null;
    game = tickCastleActivity(game, from + i / FPS, shown ? hands(game) : IDLE_REINS).game as Ridden;
    if (there(game)) return true;
  }
  return false;
}

/** A race in which she has lost sight of the course, and stands somewhere in the park. */
const strayed = (place: Spot, yaw: number, progress: number): Ridden => ({
  id: "galloping",
  state: { ...startGallop(1, 3, 0), phase: "race", said: true, time: 3, played: 3, since: 2.6, moved: 3, progress, riders: [], pony: standingPony({ ...place, yaw }, courseGround(0)) },
});
const orders = (place: Spot, yaw: number): Ridden => ({ id: "reading", state: { ...startOrders(2, 1, 0), pony: standingPony({ ...place, yaw }, GAME_PARK) } });

const fromCourse = ({ state }: Ridden) => ("progress" in state ? nearestNear(COURSE, state.pony.kart.x, state.pony.kart.z, state.progress, 12).distance : Infinity);
const fromMeadow = ({ x, z }: Spot) => Math.hypot(Math.max(0, Math.abs(x - MEADOW.x) - MEADOW.halfX), Math.max(0, Math.abs(z - MEADOW.z) - MEADOW.halfZ));

/**
 * The places, `apart` metres from one to the next, that she does not come back
 * from: to the mown way of the course, near where she left it, or to the
 * riding meadow.
 */
function lost(game: "galloping" | "reading", hands: () => Hands, apart: number, most: number): string {
  const places: Spot[] = [];
  let tried = 0;
  reachedBy(GAME_PARK, apart).forEach((place, i) => {
    const put = game === "galloping" ? strayed(place, i, [0.02, 0.2, 0.4, 0.6, 0.8][i % 5] * COURSE_LAP) : orders(place, i);
    // As the game sees it after a first moment: whoever stands beside the course is not lost.
    const start = tickCastleActivity(put, put.state.time + 1 / FPS, IDLE_REINS).game as Ridden;
    if (game === "galloping" ? fromCourse(start) <= GALLOP.off : fromMeadow(place) < 9.5) return;
    tried++;
    if (!brought(start, hands(), (g) => (game === "galloping" ? fromCourse(g) < COURSE_HALF : fromMeadow(g.state.pony.kart) < 1), most)) places.push(place);
  });
  expect(tried).toBeGreaterThan(9000 / (apart * apart));
  return `${places.length}: ${places.slice(0, 12).map(({ x, z }) => `${x},${z}`).join(" ")}`;
}

describe("a child who has lost the way in one of the castle's ridden games", () => {
  it("is brought back by the arrow from every place she can get to, whatever stands in between", () => {
    expect(lost("galloping", () => obeying(0.4), APART, 90)).toBe("0: ");
    expect(lost("reading", () => obeying(0.4), APART, 90)).toBe("0: ");
  }, LIMIT);

  it("is carried back by Domino, who knows the way, when Go is all that is pressed, as the child is told", () => {
    expect(lost("galloping", () => holding, APART, 90)).toBe("0: ");
    expect(lost("reading", () => holding, APART, 90)).toBe("0: ");
    for (const game of [strayed({ x: 0, z: 0 }, 1, 100), orders({ x: 40, z: -30 }, 1)]) {
      const told = castleWords(game.id === "galloping" ? { game: "galloping", event: { type: "astray" } } : { game: "reading", event: { type: "astray" } }, game);
      expect(told?.line, game.id).toMatch(/Domino knows the way back.*press Go/);
    }
  }, LIMIT);

  /** A round of the Gallop by a child who holds Go all the while and steers only to the side that is lit, `late` seconds after it is. */
  function ledRound(nth: number, seed: number, late: number) {
    let game = startActivity("galloping", nth, seed, 0)! as Ridden;
    const lines: string[] = [];
    const lit: (string | null)[] = [null];
    let changes: number[] = [];
    let most = 0;
    for (let i = 1; i <= 300 * FPS && game.state.phase !== "done"; i++) {
      lit.push(castleView(game, true)!.rein);
      const seen = lit[Math.max(0, i - Math.round(late * FPS))];
      const step = tickCastleActivity(game, i / FPS, { ...IDLE_REINS, throttle: 1, steer: seen === "left" ? -1 : seen === "right" ? 1 : 0 });
      if ((step.game as Ridden).state.shown !== game.state.shown) changes.push(i / FPS);
      changes = changes.filter((at) => at > i / FPS - 1);
      most = Math.max(most, changes.length);
      game = step.game as Ridden;
      for (const event of step.events) if (event.event.type === "astray") lines.push(castleWords(event, game)!.line);
    }
    return { lines, most, home: game.state.phase === "done" };
  }

  it("is told to follow the arrow and shown which way to steer when Go is held already, and gets round the whole race by that alone", () => {
    for (const nth of [1, 2, 3]) for (const seed of [3, 11, 99]) for (const late of [0.1, 0.4]) {
      const label = `${nth} ${seed} ${late}`;
      const { lines, most, home } = ledRound(nth, seed, late);
      for (const line of lines) expect(line, label).toBe("Domino knows the way back! Follow the arrow!");
      // Whoever steers at nothing leaves the way about twenty times in as long, and never comes home.
      expect(home, label).toBe(true);
      expect(lines.length, label).toBeGreaterThan(0);
      expect(lines.length, label).toBeLessThanOrEqual(5);
      // The side to steer to goes on and off no more often than that in a second.
      expect(most, label).toBeLessThanOrEqual(3);
    }
  }, LIMIT);

  it("goes at an easy canter while she finds the way by herself, however long Go is held", () => {
    for (const start of [strayed({ x: -56, z: -56 }, 1, 100), orders({ x: 52, z: -40 }, 1)]) {
      let game = start;
      const speeds: number[] = [];
      for (let i = 1; i <= 25 * FPS; i++) {
        game = tickCastleActivity(game, start.state.time + i / FPS, game.state.astray ? holding(game) : IDLE_REINS).game as Ridden;
        if (game.state.astray) speeds.push(game.state.pony.kart.speed);
      }
      expect(Math.max(...speeds), start.id).toBeGreaterThan(PONY.tops.trot);
      expect(Math.max(...speeds), start.id).toBeLessThan(PONY.tops.canter);
    }
  });

  it("gets back too when every look at the arrow is acted on a second late", () => {
    expect(lost("galloping", () => obeying(1), APART, 150)).toBe("0: ");
    expect(lost("reading", () => obeying(1), APART, 150)).toBe("0: ");
    // A place between those tried by itself: turned past her way as hard as toward it, she would go round and round here.
    const ring = tickCastleActivity(strayed({ x: 5, z: -15 }, 13, 0.6 * COURSE_LAP), 3 + 1 / FPS, IDLE_REINS).game as Ridden;
    expect(brought(ring, obeying(1), (g) => fromCourse(g) < COURSE_HALF, 150)).toBe(true);
  }, LIMIT);

  it("has the reins all the same: Domino goes where she is turned, and stops when she is to stop", () => {
    for (const start of [strayed({ x: 0, z: 0 }, 1, 100), orders({ x: 40, z: -30 }, 1)]) {
      for (const steer of [-1, 1]) {
        let game = start;
        let [turned, goes] = [0, 0];
        for (let i = 1; i <= 20 * FPS; i++) {
          const { yaw } = game.state.pony.kart;
          game = tickCastleActivity(game, start.state.time + i / FPS, { ...IDLE_REINS, throttle: 0.4, steer }).game as Ridden;
          turned += wrapYaw(game.state.pony.kart.yaw - yaw);
          if (game.state.astray) goes++;
        }
        expect(goes, "shown the way").toBeGreaterThan(10 * FPS);
        // Steering right takes her heading down, and she has gone round more than once.
        expect(turned * -steer, `${start.id} ${steer}`).toBeGreaterThan(2 * Math.PI);
        for (let i = 1; i <= 3 * FPS; i++) game = tickCastleActivity(game, start.state.time + 20 + i / FPS, { ...IDLE_REINS, throttle: 0, brake: game.state.pony.kart.speed > 0.1 ? 1 : 0 }).game as Ridden;
        expect(Math.abs(game.state.pony.kart.speed)).toBeLessThan(0.3);
      }
    }
  });

  it("is ridden by nobody else as long as the way is not lost, even with the arrow there", () => {
    const { state } = orders({ x: MEADOW.x, z: MEADOW.z }, 0.4);
    let game = { id: "reading", state: { ...state, orders: [{ steps: [{ do: "stop", where: "trees" }] }], lit: true } } as Ridden;
    expect(Math.abs(wrapYaw(wayGuide(game)!.yaw - 0.4))).toBeGreaterThan(0.5);
    for (let i = 1; i <= FPS; i++) game = tickCastleActivity(game, i / FPS, { ...IDLE_REINS, throttle: 0.4 }).game as Ridden;
    expect(game.state.pony.kart.speed).toBeGreaterThan(1);
    expect(game.state.pony.kart.yaw).toBeCloseTo(0.4, 6);
  });

  it("does not wait for the way to be found: it is looked for from the moment she has ridden off, and known when it is shown", () => {
    // From one end of the park to the other, on a quick device and on a slow one.
    for (const [game, fps] of [[strayed({ x: 44, z: -44 }, 1, 283), 60], [strayed({ x: -56, z: -56 }, 1, 131), 20], [orders({ x: 52, z: -24 }, 1), 30]] as [Ridden, number][]) {
      // Only so many ways are remembered: after as many others, the one looked for here has to be found afresh.
      for (let i = 0; i < TRAIL.kept; i++) trailTo(GAME_PARK, { x: i + 0.5, z: 0.5 });
      let on = tickCastleActivity(game, game.state.time + 1 / fps, IDLE_REINS).game as Ridden;
      const known = () => {
        const to = on.id === "galloping" ? gallopGuide(on.state) : MEADOW;
        // A look at nothing more says whether the way has got to where she is.
        return scout(trailTo(GAME_PARK, { x: to.x, z: to.z }), on.state.pony.kart, 0);
      };
      expect(known(), `${on.id} at first`).toBe(false);
      let i = 1;
      while (!on.state.astray && i < 20 * fps) on = tickCastleActivity(on, game.state.time + ++i / fps, IDLE_REINS).game as Ridden;
      expect(i / fps, "shown after a while").toBeGreaterThan(2);
      expect(known(), `${on.id} when it is shown`).toBe(true);
    }
  });

  it("is led to every fence and place an order can ask for as well, once help is there, round whatever stands in the meadow", () => {
    const steps: OrderStep[] = [...MEADOW_FENCES.map((f): OrderStep => ({ do: "jump", what: f.sign })), ...(Object.keys(ORDER_PLACES) as OrderPlace[]).map((where): OrderStep => ({ do: "stop", where }))];
    expect(steps.length).toBeGreaterThan(9);
    const missed: string[] = [];
    for (const step of steps) {
      const goal = step.do === "stop" ? ORDER_PLACES[step.where] : ORDER_FENCES[step.what];
      const from = ({ state: { pony } }: Ridden) => Math.hypot(pony.kart.x - goal.x, pony.kart.z - goal.z);
      const there = (g: Ridden) => (step.do === "stop" ? ORDER_PLACES[step.where].inside(g.state.pony.kart.x, g.state.pony.kart.z) : from(g) < 2);
      for (const [i, [x, z]] of [[-34, 34], [-34, 46], [-22, 40], [-10, 34], [-10, 47], [-22, 32]].entries()) {
        const { state } = orders({ x, z }, i * 1.7);
        const follow = obeying(0.4);
        // Whoever is to stop somewhere eases off as they come near.
        const hands: Hands = (g) => ({ ...follow(g), throttle: from(g) < 9 ? 0.3 : 1 });
        if (!brought({ id: "reading", state: { ...state, orders: [{ steps: [step] }], lit: true } } as Ridden, hands, there, 30)) missed.push(`${stepText(step)} from ${x}, ${z}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it("gets all the way round the longest race, steering most of a second late the whole time and never letting go of Go", () => {
    for (const seed of [5, 42, 79, 116, 153, 190]) {
      const lean = leaning(0.8, 30);
      let game: Ridden = { id: "galloping", state: startGallop(3, seed, 0) };
      let i = 0;
      while (game.state.phase !== "done" && i < 900 * 30) {
        const way = wayGuide(game);
        const turn = way ? wrapYaw(way.yaw - game.state.pony.kart.yaw) : game.id === "galloping" ? -steerOn(game.state) : 0;
        const reins: PonyInput = { ...IDLE_REINS, throttle: 1, steer: lean(turn) };
        game = tickCastleActivity(game, ++i / 30, game.state.phase === "ready" ? IDLE_REINS : reins).game as Ridden;
      }
      expect(game.state.phase, `seed ${seed}, after ${(i / 30).toFixed(0)} s`).toBe("done");
    }
  }, LIMIT);
});
