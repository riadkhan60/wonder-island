/**
 * Hands that play every action game the right way, for the pictures of the
 * README: what a child who does it well would do next. They are packed and
 * put into the page by scenarios/readme-pictures.js, which moves a game on with
 * them, by its own rules and without drawing it, to the moment of its picture.
 */
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { NAMED } from "@/game/chapter/partyPlaces";
import { tickSea, type SeaState } from "@/game/chapter/rescue";
import { angleDelta, clamp } from "@/game/core/math";
import { isletOf } from "@/game/chapter/sea";
import { besideIsland, ace as pilotAtSea } from "@/test/bigRescue";
import { airfieldMove } from "@/test/airfieldGames";
import { ordersHands, skilled } from "@/test/castleGames";
import { WORD_GAMES } from "@/test/castleWordGames";
import { byKeys, byTouch } from "@/test/cityGames";
import { driving } from "@/test/cupRace";
import { fairMove } from "@/test/fairGames";
import { pondHands } from "@/test/gardenGames";
import type { ActivityGame, ActivityInput, AnyPress } from "@/game/logic/activities";
import { answerActivity, pickActivityHold, pressActivity, regattaCourse, startActivity, tapActivity, tickActivity } from "@/game/logic/activities";
import { bridgeGap } from "@/game/logic/bridgeBuilder";
import { CANYON_GATES, CANYON_PARK, CANYON_POST } from "@/game/logic/canyonDriving";
import { compassGuide } from "@/game/logic/captainsCompass";
import { stackGlow } from "@/game/logic/craneStack";
import { dewToward } from "@/game/logic/doubleDew";
import { isUp } from "@/game/logic/eagleFlight";
import { sharesHelp } from "@/game/logic/fairShares";
import { shopHelp } from "@/game/logic/harbourShop";
import { COMPASS_COURSE } from "@/game/logic/harbourSite";
import { parkedKart, type Kart, type KartInput } from "@/game/logic/kart";
import { driverInput, newDriver, type Driver } from "@/game/logic/kartDriver";
import { raceGlow } from "@/game/logic/loopRace";
import { berthHelp } from "@/game/logic/measureBerth";
import { engineNumber } from "@/game/logic/numberStop";
import { sliceToward } from "@/game/logic/petalCake";
import { pipeGlow } from "@/game/logic/pipeTunnels";
import { rollGlow } from "@/game/logic/rampRoll";
import { nextRing } from "@/game/logic/pondLaps";
import { regattaGuide } from "@/game/logic/regatta";
import { routeGlow } from "@/game/logic/routePlan";
import type { PlaneInput } from "@/game/logic/plane";
import { plantToward } from "@/game/logic/seedRows";
import { clockGlow } from "@/game/logic/stationClock";
import { tallyHelp } from "@/game/logic/tallyCatch";
import { tensGlow } from "@/game/logic/tensTrain";
import { TOWN_DIG } from "@/game/logic/townSite";
import { weighGlow } from "@/game/logic/weighbridge";
import type { ActionGameId } from "@/game/world/types";

/** What is done next: what is held down, and perhaps one press, one number chosen or one thing tapped. */
export interface Move {
  input?: Partial<ActivityInput>;
  press?: AnyPress;
  number?: number;
  tap?: number;
  hold?: number;
}

/** Drives towards a place on open ground, slowing down as it comes near when it is to stop there. */
export function towards(kart: Pick<Kart, "x" | "z" | "yaw" | "speed">, to: { x: number; z: number }, { stop = false, top = 8 } = {}): KartInput {
  const far = Math.hypot(to.x - kart.x, to.z - kart.z);
  const off = angleDelta(kart.yaw, Math.atan2(to.x - kart.x, to.z - kart.z));
  const pace = stop ? Math.min(top, far < 1.2 ? 0 : 1 + far * 0.55) : top;
  return { steer: clamp(-off * 2.4, -1, 1), throttle: kart.speed < pace * (Math.abs(off) > 0.9 ? 0.5 : 1) ? 1 : 0, brake: kart.speed > pace + 0.6 ? 1 : 0 };
}

let driver: Driver | null = null;
let cup = driving();
let orders = ordersHands("deft");
/** Before each game: nobody remembers the last one. */
export function fresh(): void {
  driver = null;
  cup = driving({ lane: 0, pace: 0.97 }, 30);
  orders = ordersHands("deft");
}

const pressed = (press: AnyPress | null): Move => (press ? { press } : {});
/** The help of a game, as if it were wanted. */
const lit = <S extends { lit: boolean }>(state: S): S => ({ ...state, lit: true });

export function hands(game: ActivityGame): Move {
  switch (game.id) {
    // Breezy Peaks
    case "racing":
      return { input: { steer: game.state.calls[game.state.next] === "left" ? -1 : 1 } };
    case "flying": {
      const { pending, wants, nextPass } = game.state;
      const place = nextPass % wants.length;
      return { input: { steer: pending[place] ? (isUp(wants[place]) ? 1 : -1) : 0 } };
    }
    case "climbing":
      return game.state.phase === "choose" ? { hold: game.state.rows[game.state.row].answer } : {};
    // Turbo Canyon
    case "laps":
      return { input: cup(game.state) };
    case "gates": {
      const { state } = game;
      const { road, rows, offsets } = CANYON_GATES;
      driver ??= newDriver(state.along);
      const row = rows.map((_, i) => i).reduce((a, b) => (ahead(state.along, rows[b], road.track.length) < ahead(state.along, rows[a], road.track.length) ? b : a));
      const lane = offsets[Math.max(0, state.shown[row].indexOf(state.sum.answer))];
      const next = driverInput(state.kart, driver, 1 / 30, road, { lane, pace: 0.7 });
      driver = next.driver;
      return { input: next.input };
    }
    case "jumps": {
      const { phase, line, target } = game.state;
      if (phase !== "aim" || !game.state.said) return {};
      if (line !== target) return { input: { steer: game.state.wheel !== 0 ? 0 : line > target ? 1 : -1 } };
      return { input: { throttle: game.state.pedal === "held" ? 0 : 1 } };
    }
    case "parcels": {
      const house = CANYON_POST.houses.find((one) => one.point === game.state.clue.house)!;
      return { input: towards(game.state.kart, house, { stop: true }) };
    }
    case "parking": {
      const { kart, shown, sum } = game.state;
      const bay = CANYON_PARK.bays[shown.indexOf(sum.answer)];
      const lined = Math.abs(kart.x - bay.x) < 0.5 || kart.z < bay.z + bay.halfDepth + 1.5;
      return { input: towards(kart, { x: bay.x, z: lined ? bay.z - 0.5 : bay.z + bay.halfDepth + 3 }, { stop: lined, top: 5 }) };
    }
    case "skittles":
      return game.state.phase === "ask" && game.state.sum ? { number: game.state.sum.answer } : { input: { throttle: game.state.phase === "go" ? 1 : 0 } };
    // Builder's Town
    case "digging":
      return game.state.phase === "dig" && (game.state.bucket === "empty" || game.state.bucket === "full") && game.state.truck.leaving === null ? { press: "scoop" } : {};
    case "stacking":
      return pressed(game.state.played >= game.state.hook.busy ? stackGlow(lit(game.state)) : null);
    case "bridging": {
      const { state } = game;
      if (state.phase === "drive") return { input: { throttle: 1 } };
      if (state.phase !== "choose") return {};
      const gap = bridgeGap(state);
      return { number: state.choices.includes(gap) ? gap : state.choices[0] };
    }
    case "weighing":
      return pressed(game.state.phase === "load" ? weighGlow(lit(game.state)) : null);
    case "rolling":
      return pressed(game.state.phase === "set" ? rollGlow(lit(game.state)) : null);
    case "piping": {
      const cell = game.state.phase === "turn" ? pipeGlow(lit(game.state)) : null;
      return cell === null ? {} : { tap: cell };
    }
    // Whistle Junction
    case "steaming": {
      const glow = raceGlow(game.state);
      return { input: { throttle: glow === "brake" ? 0 : 1, brake: glow === "brake" ? 1 : 0, whistle: glow === "whistle" } };
    }
    case "coupling":
      return pressed(tensGlow(lit(game.state)));
    case "stopping": {
      const { engine, target } = game.state;
      const off = target - engineNumber(engine);
      const pace = Math.sign(off) * Math.min(3.5, Math.abs(off) * 0.3);
      if (Math.abs(off) < 1) return { input: { brake: engine.speed > 0 ? 1 : 0, throttle: engine.speed < 0 ? 1 : 0 } };
      return { input: { throttle: engine.speed < pace ? 1 : 0, brake: engine.speed > pace ? 1 : 0 } };
    }
    case "shunting": {
      const { phase, trucks, front, goal, at } = game.state;
      const to = trucks.indexOf(goal - front);
      return phase === "choose" ? { press: to > at ? "right" : to < at ? "left" : "go" } : {};
    }
    case "chiming":
      return pressed(clockGlow(lit(game.state)));
    case "routing":
      return pressed(routeGlow(lit(game.state)));
    // Puffin Harbour
    case "sailing": {
      const guide = game.state.phase === "race" ? regattaGuide(game.state, regattaCourse(game.state.round)) : null;
      return { input: guide ? sails(game.state.milo.boat, guide.yaw, 9) : {} };
    }
    case "charting": {
      const guide = compassGuide(game.state, COMPASS_COURSE);
      return { input: guide ? sails(game.state.boat, guide.yaw, guide.distance < 1.5 ? 0 : 1 + guide.distance * 0.35) : {} };
    }
    case "paying": {
      const help = shopHelp(lit(game.state));
      return typeof help === "number" ? { number: help } : help === "pay" ? { press: "go" } : help === "back" ? { press: "down" } : {};
    }
    case "sharing": {
      const help = sharesHelp(lit(game.state));
      if (!help) return {};
      return help.do === "load" ? { tap: help.boat } : help.do === "answer" ? { number: help.answer } : help.do === "fair" ? { press: "go" } : {};
    }
    case "mooring": {
      const help = berthHelp(lit(game.state));
      if (!help) return {};
      return help.do === "answer" ? { number: help.answer } : { press: help.do === "lay" ? "right" : help.do === "lift" ? "left" : "go" };
    }
    case "tallying": {
      const help = tallyHelp(lit(game.state));
      return help === null ? {} : { number: help };
    }
    // Dewdrop Garden
    case "skimming":
      return { input: { flight: pondHands(game) } };
    case "planting":
      return game.state.phase === "set" ? pressed(plantToward(game.state)) : {};
    case "doubling":
      return game.state.phase === "set" ? pressed(dewToward(game.state)) : {};
    case "mirroring": {
      const cell = game.state.phase === "paint" ? game.state.pattern.findIndex((color, i) => game.state.wing[i] !== color) : -1;
      return cell < 0 ? {} : { tap: cell };
    }
    case "slicing":
      return game.state.phase === "set" ? pressed(sliceToward(game.state)) : {};
    case "drumming": {
      const { phase, going, at, tapped, row } = game.state;
      return phase === "turn" && (going === null || (at >= 0 && row[at] && !tapped.includes(at))) ? { press: "go" } : {};
    }
    // Cogwheel City
    case "hovering":
      return { input: byKeys(game).held };
    case "coding":
    case "gearing":
    case "wiring":
    case "beaming":
    case "sifting": {
      const { press, number, tap, held } = byTouch(game);
      return { press, number, tap, input: held };
    }
    // Storybook Castle
    case "galloping":
      return { input: skilled(game.state) };
    case "reading":
      return { input: orders(game.state) };
    case "spelling":
    case "rhyming":
    case "telling":
    case "shelving": {
      const next = game.state.phase === "play" ? WORD_GAMES.find(({ id }) => id === game.id)!.next(game.state) : null;
      return next === null ? {} : { number: next };
    }
    // Lantern Fair
    case "marbling":
      return { input: { throttle: 1 } };
    case "coasting":
    case "putting":
    case "tossing":
    case "wheeling":
    case "tiling":
      return fairMove(game) ?? {};
    // Skylark Airfield
    case "zooming":
    case "drawing":
    case "posting":
    case "spotting":
    case "landing":
    case "balancing": {
      const next = airfieldMove(game);
      return next === null ? {} : "hands" in next ? { input: next.hands } : { tap: next.tap };
    }
    default:
      return {};
  }
}

const ahead = (from: number, to: number, round: number) => (((to - from) % round) + round) % round;

/** The wheel and the oars of a boat that is to go this way so fast. */
function sails(boat: Kart, yaw: number, pace: number): KartInput {
  const off = angleDelta(boat.yaw, yaw);
  return { steer: clamp(-off * 2, -1, 1), throttle: boat.speed < pace * (Math.abs(off) > 1 ? 0.4 : 1) ? 1 : 0, brake: boat.speed > pace + 0.8 ? 1 : 0 };
}

/** The digger where its arm reaches the sand or the truck, on the side it starts from. */
export function diggerBy(what: "pile" | "truck"): Kart {
  const thing = TOWN_DIG[what];
  const [dx, dz] = [TOWN_DIG.start.x - thing.x, TOWN_DIG.start.z - thing.z];
  const far = Math.hypot(dx, dz);
  const out = thing.reach - 0.3;
  return parkedKart({ x: thing.x + (dx / far) * out, z: thing.z + (dz / far) * out, yaw: Math.atan2(-dx, -dz) }, TOWN_DIG.world);
}

// ---------------------------------------------------------------------------
// The moments of the pictures
// ---------------------------------------------------------------------------

type StateOf<G extends ActionGameId> = Extract<ActivityGame, { id: G }>["state"];

/** What is to be seen of a game in a picture, and how it comes to that. */
export interface Moment<G extends ActionGameId = ActionGameId> {
  game: G;
  /** Round one, and what chance deals from this number, unless something else is said here. */
  round?: number;
  seed?: number;
  /** What has to be asked for or dealt at the start: the first number from `seed` on that does it is taken. */
  dealt?: (state: StateOf<G>) => boolean;
  /** Changed at the start. */
  begins?: (state: StateOf<G>) => Partial<StateOf<G>>;
  /** The moment itself. */
  until: (state: StateOf<G>) => boolean;
  /** What is done instead of the right thing: that is done where it is null. */
  does?: (state: StateOf<G>) => Move | null;
  /** For so many seconds after it the child only looks on. */
  then?: number;
  /** The moment just before the last press that led to it. */
  before?: boolean;
  /** What was said on the way is over by now. */
  quiet?: boolean;
}
const moment = <G extends ActionGameId>(one: Moment<G>): Moment => one as unknown as Moment;
/** How long this part of a game has been going on. */
const since = (state: { played: number; since: number }) => state.played - state.since;
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Milo sails off last, so that he sees the other two boats ahead of him. */
const lags = (s: { phase: string; played: number }): Move | null => (s.phase === "race" && s.played > 4.9 ? null : {});

export const MOMENTS: Record<string, Moment> = {
  // Breezy Peaks
  "peaks-race": moment({ game: "racing", dealt: (s) => s.calls[0] === "right", until: (s) => s.phase === "race" && s.called > s.next && s.calls[s.next] === "right" && s.time - s.since > 1.5 }),
  "peaks-flight": moment({ game: "flying", dealt: (s) => s.wants[0] === "low", until: (s) => s.calledPass === s.nextPass && s.nextPass === 0 && s.phase === "loop" && s.time - s.since > 1 }),
  "peaks-climb": moment({ game: "climbing", until: (s) => s.phase === "choose" && s.row === 2 }),
  "peaks-lambs": moment({ game: "herding", until: (s) => s.phase === "herd" && !s.shown }),
  // Turbo Canyon
  "canyon-race": moment({ game: "laps", does: (s) => ({ input: { throttle: s.phase === "race" && s.time - s.went > 1 ? 1 : 0 } }), until: (s) => s.named > 0, then: 0.1 }),
  "canyon-gates": moment({ game: "gates", dealt: (s) => s.sum.text === "4 + 8", until: (s) => s.said && gatesAhead(s.along) < 13 }),
  "canyon-jump": moment({ game: "jumps", dealt: (s) => s.target === 4, until: (s) => s.phase === "landed" && since(s) > 0.5 }),
  "canyon-parcels": moment({ game: "parcels", dealt: (s) => s.clue.house === "north", begins: () => ({ stops: 3 }), until: (s) => s.said && near(s.kart, CANYON_POST.houses.find(({ point }) => point === "north")!) < 15 }),
  "canyon-parking": moment({ game: "parking", dealt: (s) => s.sum.answer === 93 && [12, 83, 92, 39].every((n) => s.shown.includes(n)), does: () => ({ input: { throttle: 0.7 } }), until: (s) => s.said && s.kart.z < CANYON_PARK.bays[0].z + CANYON_PARK.bays[0].halfDepth + 0.8 }),
  "canyon-skittles": moment({ game: "skittles", until: (s) => s.phase === "ask", quiet: true }),
  // Builder's Town
  "town-dig-tip-1": moment({ game: "digging", dealt: (s) => s.truck.boxes === 1 || s.truck.already > 0, until: (s) => s.truck.load > s.truck.already }),
  "town-crane-carry": moment({ game: "stacking", dealt: (s) => s.plan[0].map(({ colour }) => colour).join() === "blue,red,blue", until: (s) => s.right === 1 && s.hook.holding !== null && s.played >= s.hook.busy }),
  "town-bridge-planks": moment({ game: "bridging", dealt: (s) => s.ditches[0].width === 3, until: (s) => s.phase === "choose", then: 0.8 }),
  "town-scale-level-1": moment({ game: "weighing", until: (s) => s.phase === "level" && since(s) > 0.6 }),
  "town-ramp-roll-1": moment({ game: "rolling", dealt: (s) => s.target === 2, until: (s) => s.phase === "roll" && s.played > s.since + 0.03, then: 0.7 }),
  "town-pipes-nearly": moment({ game: "piping", until: (s) => s.phase === "flow", before: true, quiet: true }),
  // Whistle Junction
  "railway-race": moment({ game: "steaming", until: (s) => s.phase === "race" && s.place === 1 && raceGlow(s) === "brake" }),
  "railway-tens": moment({ game: "coupling", dealt: (s) => s.waiting + s.aboard === 27, until: (s) => s.phase === "build" && s.coaches === 2 && s.trucks === 6 }),
  "railway-stop": moment({ game: "stopping", dealt: (s) => s.target === 70, until: (s) => engineNumber(s.engine) > 2.5 }),
  "railway-yard": moment({ game: "shunting", dealt: (s) => s.front === 1, until: (s) => s.phase === "coupled" }),
  "railway-clock": moment({ game: "chiming", dealt: (s) => s.target === 180, until: (s) => s.phase === "set" && ((s.target - s.minutes) % 720 + 720) % 720 <= 120, then: 1 }),
  "railway-route": moment({ game: "routing", dealt: (s) => s.halt === "halt-2", until: (s) => s.phase === "plan" && s.arrows.length >= 3 && routeGlow(lit(s)) === "go" }),
  // Puffin Harbour
  "harbour-regatta": moment({ game: "sailing", does: lags, until: (s) => s.phase === "race" && s.milo.boat.x > -2 }),
  "harbour-compass": moment({ game: "charting", dealt: (s) => s.clue.square.col === 1 && s.clue.square.row === 0, until: (s) => (compassGuide(s, COMPASS_COURSE)?.distance ?? 99) < 3.4 }),
  "harbour-shop": moment({ game: "paying", dealt: (s) => s.due === 8 && s.ware === "rope", until: (s) => s.counter.length === 1, then: 0.5 }),
  "harbour-shares": moment({ game: "sharing", dealt: (s) => s.crates === 6 && s.boats.length === 2, does: () => ({ tap: 0 }), until: (s) => s.boats[0] === 3 }),
  "harbour-berth": moment({ game: "mooring", dealt: (s) => s.boats[0] === 4, until: (s) => s.laid === 4 }),
  "harbour-tally": moment({ game: "tallying", dealt: (s) => (["biscuit", "shell", "weed"] as const).map((what) => s.catch.filter((one) => one === what).length).join() === "4,3,1", until: (s) => s.asking !== null }),
  // Dewdrop Garden
  "garden-laps": moment({ game: "skimming", until: (s) => { const ring = nextRing(s); return s.phase === "race" && s.next >= 1 && ring !== null && near(ring, s.flyer) < 4.5; } }),
  "garden-rows": moment({ game: "planting", dealt: (s) => s.ask.rows === 3 && s.ask.each === 5, until: (s) => s.phase === "rest" }),
  "garden-dew": moment({ game: "doubling", dealt: (s) => s.left === 4, until: (s) => s.phase === "set" && s.right === 4 }),
  "garden-wings": moment({ game: "mirroring", dealt: (s) => s.pattern.filter(Boolean).length === 3, until: (s) => s.phase === "flap" }),
  "garden-cake": moment({ game: "slicing", dealt: (s) => s.shape === "round" && s.want === 2, until: (s) => s.phase === "show" && since(s) > 0.6 }),
  "garden-drum": moment({ game: "drumming", dealt: (s) => s.row.map(Number).join("") === "1110", until: (s) => s.phase === "listen" && s.at === 3 }),
  // Cogwheel City
  "city-race": moment({ game: "hovering", until: (s) => s.phase === "race" && s.clock - s.since > 3 }),
  "city-orders": moment({ game: "coding", dealt: (s) => s.answers[0][0] === "forward" && s.answers[0].includes("left"), until: (s) => s.phase === "run" && since(s) > 0.9 }),
  "city-gears": moment({ game: "gearing", dealt: ({ board }) => board.prize === "roundabout" && board.open[0] === 1 && board.right[1] === 16 && board.right[2] === 8, until: (s) => s.phase === "run" && since(s) > 1 }),
  "city-wires": moment({ game: "wiring", until: (s) => s.phase === "run" && since(s) > 1 }),
  "city-beam": moment({ game: "beaming", until: (s) => s.phase === "play" && s.right === 2 && s.awake.filter(Boolean).length === 1 && s.played - s.since > 0.3 }),
  "city-sorting": moment({ game: "sifting", dealt: ({ board: { rule, things } }) => rule[0].is === "big" && !rule[0].not && things[0].size === "small" && things[0].shape === "pointed" && things[0].bow && things[1].size === "big" && things[1].shape === "square", until: (s) => s.phase === "play" && s.at === 1 && s.sent === null }),
  // Storybook Castle
  "castle-gallop": moment({ game: "galloping", until: (s) => s.phase === "race" && since(s) > 3 }),
  "castle-orders": moment({ game: "reading", dealt: (s) => { const first = s.orders[0].steps[0]; return first.do === "jump" && first.what === "sun"; }, until: (s) => since(s) > 2.5 }),
  "castle-moat": moment({ game: "spelling", dealt: (s) => s.word === "cat" && ["i", "a", "u"].every((letter) => s.stones[1].includes(letter)), until: (s) => s.across === 1, then: 1.6 }),
  "castle-rhymes": moment({ game: "rhyming", dealt: (s) => s.word === "cat" && s.offers.includes("bat"), does: (s) => ({ number: s.offers.indexOf("bat") }), until: (s) => s.done.length === 1, then: 1 }),
  "castle-tapestry": moment({ game: "telling", dealt: (s) => s.lines[0].includes("Hen"), does: (s) => ({ tap: s.laid.indexOf(0) }), until: (s) => s.chosen !== null, then: 0.8 }),
  "castle-library": moment({ game: "shelving", until: (s) => s.put >= 1 && s.phase === "play", then: 1 }),
  // Lantern Fair
  "funfair-race": moment({ game: "marbling", until: (s) => s.phase === "race" && since(s) > 9 }),
  "funfair-coaster": moment({ game: "coasting", until: (s) => s.car !== null && s.over === 1, then: 0.1 }),
  "funfair-golf": moment({ game: "putting", does: () => ({}), until: () => true, then: 1.5 }),
  "funfair-hoops": moment({ game: "tossing", dealt: (s) => s.total === 6, until: (s) => s.over.length === 2 && s.flying === null }),
  "funfair-wheel": moment({ game: "wheeling", dealt: (s) => s.ask.kind === "bring" && s.ask.who === "paco" && s.dealt[0] === "3 1", until: (s) => s.turning !== null && s.turning.turn.quarters >= 2 && s.played - s.turning.since > 1.2 }),
  "funfair-stage": moment({ game: "tiling", dealt: (s) => s.floor.name === "mushroom", until: (s) => s.laid.filter(Boolean).length === 1 && s.hand !== null }),
  // Skylark Airfield
  "airfield-race": moment({ game: "zooming", until: (s) => s.phase === "race" && since(s) > 6.4 }),
  "airfield-drawing": moment({ game: "drawing", round: 2, until: (s) => s.next >= s.puffs.filter(({ step }) => step !== null).length - 2 }),
  "airfield-post": moment({ game: "posting", dealt: (s) => s.clue === "shape" && s.flights.flat()[0] === "europe" && s.flights.flat()[1] === "asia", until: (s) => s.right === 1 && s.phase === "play" && s.falling === null }),
  "airfield-photo": moment({ game: "spotting", round: 2, dealt: (s) => s.photos[0].thing === "tent-round", until: (s) => s.plane.about !== null && near(s.plane, s.plane.about) < 10 }),
  "airfield-tower": moment({ game: "landing", dealt: (s) => s.rule.kind === "lowest" && Math.min(...s.planes.map(({ n }) => n)) === 200, until: (s) => s.right === 1 && s.phase === "play", then: 0.6 }),
  "airfield-cargo": moment({ game: "balancing", round: 2, dealt: (s) => s.side === "nose" && s.theirs.join() === "2,2", until: (s) => s.ours.length > 0 && s.phase === "rest", then: 1 }),

  // On a phone
  "phone-peaks-race": moment({ game: "racing", dealt: (s) => s.calls[0] === "right", until: (s) => s.phase === "race" && s.called > s.next && s.calls[s.next] === "right" && s.time - s.since > 1.5 }),
  "phone-canyon-race": moment({ game: "laps", does: (s) => ({ input: { throttle: s.phase === "race" && s.time - s.went > 1 ? 1 : 0 } }), until: (s) => s.named > 0, then: 0.1 }),
  "phone-town-dig-go-1": moment({ game: "digging", does: () => ({ input: { throttle: 1 } }), until: (s) => s.kart.speed > 1.2 }),
  "phone-railway-race": moment({ game: "steaming", until: (s) => s.phase === "race" && s.place === 1 && raceGlow(s) === null && s.run > 60 }),
  "phone-harbour-regatta": moment({ game: "sailing", does: lags, until: (s) => s.phase === "race" && s.milo.boat.x > -4 }),
  "phone-garden-rings": moment({ game: "skimming", until: (s) => { const ring = nextRing(s); return s.phase === "race" && ring !== null && near(ring, s.flyer) < 5; } }),
  "phone-castle-gallop": moment({ game: "galloping", until: (s) => s.phase === "race" && since(s) > 3.4 }),
  "phone-funfair-race": moment({ game: "marbling", until: (s) => s.phase === "race" && since(s) > 9 }),
  "phone-city-race": moment({ game: "hovering", until: (s) => s.phase === "ready" && s.words === 2 }),
  "phone-airfield-race": moment({ game: "zooming", until: (s) => s.phase === "race" && since(s) > 3.6 }),
  "phone-town-wide-scale-2": moment({ game: "weighing", dealt: (s) => s.weight === 3, until: (s) => s.phase === "load" && s.bricks === 1, then: 0.8 }),
  "phone-harbour-shop-wide": moment({ game: "paying", dealt: (s) => s.due === 9 && s.ware === "lantern", until: (s) => s.counter.length === 2, then: 0.4 }),
  "phone-garden-wings-wide": moment({ game: "mirroring", dealt: (s) => s.pattern.filter(Boolean).length === 3, until: (s) => s.wing.filter(Boolean).length === 2, then: 0.4 }),
  "phone-castle-moat-wide": moment({ game: "spelling", dealt: (s) => s.word === "cat", does: (s) => ({ number: s.stones[0].findIndex((letter) => letter !== "c") }), until: (s) => s.dipped !== null, then: 0.8 }),
  "phone-funfair-hoops-wide": moment({ game: "tossing", dealt: (s) => s.total === 7, until: (s) => s.over.length === 2 && s.flying === null, then: 0.4 }),
  "phone-city-wires": moment({ game: "wiring", until: (s) => s.right === 3 && s.good, then: 0.6 }),
  "phone-airfield-post-wide": moment({ game: "posting", round: 2, dealt: (s) => s.flights.flat()[0] === "south-america", until: (s) => s.right === 1, then: 1.4 }),
};
const gatesAhead = (along: number) => Math.min(...CANYON_GATES.rows.map((row) => ahead(along, row, CANYON_GATES.road.track.length)));

/** Whoever moves a game on: the game itself in the page, with all it says and shows, or its bare rules. */
export interface Turns {
  now: () => number;
  game: () => ActivityGame | null;
  put: (game: ActivityGame) => void;
  /** So many seconds later, with this held down. */
  tick: (seconds: number, input: ActivityInput) => void;
  press: (press: AnyPress) => void;
  number: (number: number) => void;
  tap: (thing: number) => void;
  hold: (column: number) => void;
}

const STEP = 1 / 30;
const STILL: ActivityInput = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };

/** Has the game that was just started dealt as the picture wants it. */
export function deal(one: Moment, turns: Turns): void {
  fresh();
  const { seed = 7, dealt } = one;
  let game: ActivityGame | null = null;
  for (let from = seed; from < seed + 3000 && !game; from++) {
    const next = startActivity(one.game, one.round ?? 1, from, turns.now());
    if (!dealt || dealt(next.state)) game = next;
  }
  if (!game) throw new Error("nothing is dealt that way");
  turns.put(one.begins ? ({ ...game, state: { ...game.state, ...one.begins(game.state) } } as ActivityGame) : game);
}

/** Plays on to the moment of the picture. */
export function playTo(one: Moment, turns: Turns, most = 240, milo = STILL.milo): void {
  let pressed = 0;
  let last: ActivityGame | null = null;
  for (const end = turns.now() + most; ; ) {
    const game = turns.game();
    if (!game || game.id !== one.game || game.state.phase === "done") throw new Error("the game was over before");
    if (one.until(game.state)) break;
    if (turns.now() > end) throw new Error(`it never came to that: ${JSON.stringify(game.state).slice(0, 600)}`);
    const move = one.does?.(game.state) ?? hands(game);
    turns.tick(STEP, { ...STILL, milo, ...move.input });
    // A child presses now and then; only the drum wants to be hit in time.
    if (turns.now() - pressed < 0.4 && game.id !== "drumming") continue;
    const { press, number, tap, hold } = move;
    if (press === undefined && number === undefined && tap === undefined && hold === undefined) continue;
    pressed = turns.now();
    last = turns.game();
    if (press === "scoop" && game.id === "digging") turns.put({ id: "digging", state: { ...game.state, kart: diggerBy(game.state.bucket === "empty" ? "pile" : "truck") } });
    if (press !== undefined) turns.press(press);
    if (number !== undefined) turns.number(number);
    if (tap !== undefined) turns.tap(tap);
    if (hold !== undefined) turns.hold(hold);
  }
  if (one.before && last) turns.put(last);
  for (let left = one.then ?? 0; left > 0; left -= STEP) turns.tick(STEP, { ...STILL, milo });
}

/** The bare rules, with no page round them: to try a moment out. */
export function bare(id: ActionGameId): Turns {
  let now = 100;
  let game: ActivityGame | null = startActivity(id, 1, 7, now);
  const with_ = (step: { game: ActivityGame }) => { game = step.game; };
  return {
    now: () => now,
    game: () => game,
    put: (next) => { game = next; },
    tick: (seconds, input) => { now += seconds; with_(tickActivity(game!, now, input)); },
    press: (press) => with_(pressActivity(game!, press)),
    number: (number) => with_(answerActivity(game!, number)),
    tap: (thing) => with_(tapActivity(game!, thing)),
    hold: (column) => with_(pickActivityHold(game!, column, now)),
  };
}

// ---------------------------------------------------------------------------
// The last chapter
// ---------------------------------------------------------------------------

/** What is to be seen of the flight over the wide sea: where he is, who has been fetched before, and until when he flies on. */
export interface SeaMoment {
  at: GuestWorld;
  home: readonly GuestWorld[];
  /** How far from the island he starts, when not close beside it. */
  far?: number;
  /** How far he is turned away from it as he starts. */
  turned?: number;
  until: (sea: SeaState) => boolean;
  then?: number;
  /** Whether nothing is pressed any more from that moment on. */
  rests?: boolean;
  /** Then she is so far from the island and so high, and flies at it this way, in degrees. */
  sees?: { from: number; far: number; high: number };
}
const first = (n: number) => GUEST_WORLDS.slice(0, n);
const others = (world: GuestWorld) => GUEST_WORLDS.filter((one) => one !== world);
export const SEA_MOMENTS: Record<string, SeaMoment> = {
  "rescue-sea": { at: "town", home: ["snow", "harbour", "valley"], far: 78, turned: 0.75, until: (sea) => sea.met.includes("town"), then: 1.1 },
  "rescue-cloud": { at: "forest", home: [], far: 62, until: (sea) => sea.met.includes("forest") },
  "rescue-wakes": { at: "castle", home: first(3), until: (sea) => sea.islands.castle.stage === "waking", then: 1.8 },
  "rescue-aboard": { at: "castle", home: first(3), until: (sea) => sea.show === null && sea.islands.castle.stage === "boarding" && sea.islands.castle.aboard >= 5, then: 0.5, sees: { from: 250, far: 62, high: 17 } },
  "rescue-littles": { at: "castle", home: first(4), until: (sea) => sea.islands.castle.caught.filter((at) => at !== null).length === 4 },
  "rescue-parade": { at: "castle", home: first(3), until: (sea) => sea.show?.kind === "joining", then: 2.6 },
  "rescue-great": { at: "castle", home: others("castle"), until: (sea) => sea.phase === "round" && sea.now - sea.since > 2.3, then: 0.4, rests: true },
  "rescue-opens": { at: "castle", home: others("castle"), until: (sea) => sea.phase === "opening", then: 3.2 },
  "phone-rescue-wide": { at: "harbour", home: first(4), until: (sea) => sea.islands.harbour.caught.length === 5 && sea.islands.harbour.caught.every((at) => at !== null) },
};

/** Flies to the moment of the picture. `put` shows the sea, and `tick` flies on in the game or by the bare rules. */
export function flyTo(one: SeaMoment, sea: { get: () => SeaState; put: (sea: SeaState) => void; now: () => number; tick: (seconds: number, hands: PlaneInput | null) => void }, most = 400): void {
  const start = besideIsland(one.at, one.home);
  sea.put({ ...start, now: sea.now(), since: sea.now(), plane: { ...start.plane, x: start.plane.x - 40 + (one.far ?? 40), yaw: start.plane.yaw + (one.turned ?? 0) } });
  const from = sea.now();
  while (!one.until(sea.get())) {
    if (sea.now() > from + most) throw new Error(`it never came to that: ${sea.get().phase} ${JSON.stringify(sea.get().islands[one.at])}`);
    sea.tick(STEP, pilotAtSea(sea.get()));
  }
  for (let left = one.then ?? 0; left > 0; left -= STEP) sea.tick(STEP, one.rests ? null : pilotAtSea(sea.get()));
  if (!one.sees) return;
  const { x, z } = isletOf(one.at), way = (one.sees.from * Math.PI) / 180, state = sea.get();
  sea.put({ ...state, plane: { ...state.plane, x: x - Math.sin(way) * one.sees.far, z: z - Math.cos(way) * one.sees.far, y: one.sees.high, level: one.sees.high, yaw: way + 0.12 } });
}
export { isletOf };
/** The sea with no page round it. */
export function bareSea() {
  let now = 100;
  let state = besideIsland("forest");
  return { get: () => state, put: (next: SeaState) => { state = next; }, now: () => now, tick: (seconds: number, hands: PlaneInput | null) => { now += seconds; ({ state } = tickSea(state, now, hands)); } };
}

/** Where somebody stands at the party. */
export const atParty = (who: string) => NAMED.find((guest) => guest.who.id === who) ?? null;
