"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { WHISTLE_BOARDS, raceGlow } from "@/game/logic/loopRace";
import { lineMarks, stopGlow } from "@/game/logic/numberStop";
import { truckOut, YARD, yardGlow } from "@/game/logic/tenYard";
import { haltNumber } from "@/game/logic/routePlan";
import { pointsShown } from "@/game/logic/railwaySite";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { CLOCK_TOWER, NUMBER_LINE } from "@/game/world/railway/sites";
import { BASE_HEIGHT } from "@/game/world/railway/terrain";
import { numberX } from "@/game/world/railway/tracks";
import { spawnBurst } from "../../effects/particleBus";
import { box, part } from "../../lib/geometry";
import { CONFETTI, GOLD, gameOn, haloPulse, newHaloMaterial } from "../canyon/inPlay";
import { TOWER_SIZE } from "./landmarks";
import { Moving, Plates, type Put, type PutPlate } from "./Moving";
import { PAINT, YARD_PAINT } from "./palette";
import { arrowPlaces, boardPlace, closedPlace, crowdPlace, HALT_BOARDS, lineEngine, nextPoints, parcelSpot, STOPS, trainPast, trainSpot, yardTruck, type PlatformTrain } from "./playKit";
import { RAIL_TOP, YARD_LINES } from "./rails";
import { railView } from "./railView";
import {
  buildArrow,
  buildClosed,
  buildCoach,
  buildGoodsCrate,
  buildGoodsTruck,
  buildParcel,
  buildPassenger,
  buildPointer,
  buildPostTruck,
  buildRing,
  buildSmallTruck,
  buildWhistleBoard,
  COACH,
  coachSeat,
  cratePlace,
  ENGINE_SIZE,
  GOODS,
  PASSENGERS,
  SMALL_TRUCK,
} from "./train";

/** Geometry made once for as long as a piece is on the page. */
function useKit<T extends Record<string, THREE.BufferGeometry>>(make: () => T): T {
  const [kit] = useState(make);
  useEffect(() => () => Object.values(kit).forEach((geometry) => geometry.dispose()), [kit]);
  return kit;
}

/** A glow round whatever is wanted next: `spot` says where and how big each frame, or nothing at all. */
function Halo({ spot }: { spot: (out: THREE.Vector3) => number | null }) {
  const material = useMemo(() => newHaloMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  const ref = useRef<THREE.Sprite>(null);
  const latest = useRef(spot);
  useEffect(() => {
    latest.current = spot;
  }, [spot]);
  useFrame(() => {
    const sprite = ref.current;
    if (!sprite) return;
    const size = latest.current(sprite.position);
    sprite.visible = size !== null;
    if (size === null) return;
    const pulse = haloPulse(runtime.time);
    sprite.material.opacity = pulse.bright;
    sprite.scale.setScalar(size * pulse.size);
  });
  return <sprite ref={ref} material={material} visible={false} />;
}

const gold = (x: number, y: number, z: number) => spawnBurst({ x, y, z, count: 14, colors: GOLD, speed: 2.8, lift: 2.4, gravity: 5, life: 1, size: 0.22 });
const confetti = (x: number, y: number, z: number) => spawnBurst({ x, y, z, count: 26, colors: CONFETTI, speed: 4.2, lift: 3.2, gravity: 6, life: 1.4, size: 0.26 });

// ---------------------------------------------------------------------------
// The platform: Maggie's trains and Gilbert's
// ---------------------------------------------------------------------------

/** Every train at the platform now, and how far each is past its stopping place. */
function eachTrain(visit: (train: PlatformTrain, past: number, leaving: boolean, stop: number) => void): void {
  const { here, going } = railView.trains;
  const stop = gameOn("chiming") ? STOPS.chiming : STOPS.coupling;
  if (here) visit(here, trainPast(here, false).past, false, stop);
  if (going) visit(going, trainPast(going, true).past, true, stop);
}

const standing = { x: 0, z: 0 };
const SEATS = Array.from({ length: COACH.seats }, (_, i) => coachSeat(i));
const TRUCK_SEAT = [0, SMALL_TRUCK.seatY, 0] as const;

/** Maggie's coaches and little trucks behind their engines, the friends waiting on the platform in tens and ones, and the same friends in their seats as the train pulls out. */
function PlatformTrains() {
  const kit = useKit(() => ({ coach: buildCoach(), truck: buildSmallTruck(), friend: buildPassenger() }));
  const pulled = (kind: "coach" | "truck") => (put: Put) =>
    eachTrain((train, past, _, stop) => {
      for (const one of train.pulls) {
        if (one.kind !== kind) continue;
        const at = trainSpot(stop, past, one.back);
        put(at.x, RAIL_TOP, at.z, at.yaw);
      }
    });
  const friends = (put: Put) => {
    const tens = gameOn("coupling");
    let who = 0;
    if (tens?.phase === "build") {
      for (const [count, end] of [[tens.waiting, "clock"], [tens.aboard, "crossing"]] as const) {
        for (let i = 0; i < count; i++) {
          const { x, z } = crowdPlace(i, count, end, standing);
          // Each gives a little hop now and then, not all together.
          const hop = Math.max(0, Math.sin(runtime.time * 2.2 + i * 1.7)) ** 8 * 0.12;
          put(x, BASE_HEIGHT + hop, z, 0.1 * Math.sin(i * 2.1), 1.35, 0, PASSENGERS[who++ % PASSENGERS.length]);
        }
      }
    }
    eachTrain((train, past, leaving, stop) => {
      // A train is boarded as it leaves; Gilbert's come in with everybody on.
      if (tens && !leaving) return;
      for (const one of train.pulls) {
        const at = trainSpot(stop, past, one.back);
        const sin = Math.sin(at.yaw);
        const cos = Math.cos(at.yaw);
        for (let i = 0; i < (one.kind === "coach" ? COACH.seats : 1); i++) {
          const [x, y, z] = one.kind === "coach" ? SEATS[i] : TRUCK_SEAT;
          put(at.x + x * cos + z * sin, RAIL_TOP + y, at.z - x * sin + z * cos, at.yaw, 1, 0, PASSENGERS[who++ % PASSENGERS.length]);
        }
      }
    });
  };
  return (
    <>
      <Moving geometry={kit.coach} most={20} fill={pulled("coach")} castShadow />
      <Moving geometry={kit.truck} most={20} fill={pulled("truck")} castShadow />
      <Moving geometry={kit.friend} most={210} fill={friends} />
    </>
  );
}

// ---------------------------------------------------------------------------
// The goods yard
// ---------------------------------------------------------------------------

/** Pippa's trucks: one waiting on the front track and one in each siding, with crates to count or a number to read, a ring round the one picked, and a halo on the one that fits when the way is lit up. */
function YardPieces() {
  const kit = useKit(() => ({ first: buildGoodsTruck(YARD_PAINT.goal), other: buildGoodsTruck(YARD_PAINT.other), crate: buildGoodsCrate(), ring: buildRing(1.35) }));
  const crates = (state: { round: number }) => YARD.crates[state.round - 1];
  const each = (visit: (count: number, x: number, z: number, yaw: number) => void) => {
    const state = gameOn("shunting");
    if (!state) return;
    visit(state.front, YARD_LINES.goalX, YARD_LINES.front.z, Math.PI / 2);
    state.trucks.forEach((count, i) => {
      const at = yardTruck(state, i);
      visit(count, at.x, at.z, at.yaw);
    });
  };
  const load = (put: Put) => {
    const state = gameOn("shunting");
    if (!state || !crates(state)) return;
    each((count, x, z, yaw) => {
      for (let i = 0; i < count; i++) {
        const [dx, dy, dz] = cratePlace(i);
        put(x + dx * Math.cos(yaw) + dz * Math.sin(yaw), RAIL_TOP + dy, z - dx * Math.sin(yaw) + dz * Math.cos(yaw), yaw);
      }
    });
  };
  const numbers = (put: PutPlate) => {
    const state = gameOn("shunting");
    if (!state || crates(state)) return;
    each((count, x, z) => put(String(count), x, RAIL_TOP + 1.3, z + 0.1, 0, 1.15, -0.35));
  };
  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game !== "shunting") return;
        if (event.type === "right") gold(YARD_LINES.goalX - 1, RAIL_TOP + 1.6, YARD_LINES.front.z);
        if (event.type === "finish") confetti(YARD_LINES.goalX - 1, RAIL_TOP + 2, YARD_LINES.front.z);
      }),
    [],
  );
  return (
    <>
      <Moving
        geometry={kit.first}
        most={1}
        castShadow
        fill={(put) => {
          if (gameOn("shunting")) put(YARD_LINES.goalX, RAIL_TOP, YARD_LINES.front.z, Math.PI / 2);
        }}
      />
      <Moving
        geometry={kit.other}
        most={YARD.sidings}
        castShadow
        fill={(put) => {
          const state = gameOn("shunting");
          state?.trucks.forEach((_, i) => {
            const at = yardTruck(state, i);
            put(at.x, RAIL_TOP, at.z, at.yaw);
          });
        }}
      />
      <Moving geometry={kit.crate} most={50} fill={load} />
      <Plates most={YARD.sidings + 1} fill={numbers} />
      <Moving
        geometry={kit.ring}
        most={1}
        fill={(put) => {
          const state = gameOn("shunting");
          if (state?.phase !== "choose" || truckOut(state) > 0) return;
          const at = yardTruck(state, state.at);
          put(at.x, BASE_HEIGHT + 0.2, at.z);
        }}
      />
      <Halo
        spot={(out) => {
          const state = gameOn("shunting");
          const siding = state ? yardGlow(state) : null;
          if (!state || siding === null) return null;
          const at = yardTruck(state, siding);
          out.set(at.x, RAIL_TOP + 1.1, at.z);
          return 4.2;
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// The numbers beside the line
// ---------------------------------------------------------------------------

/** Where the marks and the numbers stand, south of the rails, and how the numbers lean back to be read. */
const LINE = { mark: NUMBER_LINE.z + 1.75, label: NUMBER_LINE.z + 3.5, lean: -0.95 } as const;

/** Clyde's number line: a mark every ten or five and a number on some of them, always there, changing with the round; a red pointer that goes along with the engine; and a halo on the number wanted when it is lit up. */
function LinePieces() {
  const kit = useKit(() => ({ mark: part(box(0.12, 0.08, 1.1), PAINT.ink), tall: part(box(0.2, 0.1, 1.5), PAINT.red), pointer: buildPointer() }));
  const shown = () => lineMarks(gameOn("stopping")?.round ?? 1);
  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game !== "stopping") return;
        const state = gameOn("stopping");
        if (!state) return;
        const { x } = lineEngine(state);
        if (event.type === "right") gold(x, RAIL_TOP + 2.4, NUMBER_LINE.z + 1);
        if (event.type === "finish") confetti(x, RAIL_TOP + 2.8, NUMBER_LINE.z + 1);
      }),
    [],
  );
  return (
    <>
      <Moving
        geometry={kit.mark}
        most={21}
        fill={(put) => {
          const { mark, label } = shown();
          for (let n = 0; n <= 100; n += mark) if (n % label !== 0) put(numberX(n), BASE_HEIGHT + 0.06, LINE.mark);
        }}
      />
      <Moving
        geometry={kit.tall}
        most={11}
        fill={(put) => {
          const { label } = shown();
          for (let n = 0; n <= 100; n += label) put(numberX(n), BASE_HEIGHT + 0.06, LINE.mark);
        }}
      />
      <Plates
        most={11}
        fill={(put) => {
          const { label } = shown();
          for (let n = 0; n <= 100; n += label) put(String(n), numberX(n), BASE_HEIGHT + 0.5, LINE.label, 0, 1.45, LINE.lean);
        }}
      />
      <Moving
        geometry={kit.pointer}
        most={1}
        fill={(put) => {
          const state = gameOn("stopping");
          if (state) put(lineEngine(state).x, BASE_HEIGHT + 0.12, NUMBER_LINE.z + 1.2, 0, 1.6);
        }}
      />
      <Halo
        spot={(out) => {
          const state = gameOn("stopping");
          if (!state || stopGlow(state) === null) return null;
          out.set(numberX(state.target), BASE_HEIGHT + 0.7, LINE.mark);
          return 3.4;
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// The whistle boards, and the clock
// ---------------------------------------------------------------------------

/** The boards before the tunnel and the crossing, always there; the one ahead glows when a whistle is wanted. */
function BoardPieces() {
  const kit = useKit(() => ({ board: buildWhistleBoard() }));
  const places = useMemo(() => WHISTLE_BOARDS.map((board) => ({ board, at: boardPlace(board.at) })), []);
  return (
    <>
      <Moving
        geometry={kit.board}
        most={places.length}
        fill={(put) => {
          // The one by the platform is out of the way of the trains that are counted there.
          if (!gameOn("coupling") && !gameOn("chiming")) for (const { at } of places) put(at.x, BASE_HEIGHT, at.z, at.yaw);
        }}
      />
      <Halo
        spot={(out) => {
          const state = gameOn("steaming");
          if (!state || !state.board || raceGlow(state) !== "whistle") return null;
          const one = places.find(({ board }) => board.place === state.board);
          if (!one) return null;
          out.set(one.at.x, BASE_HEIGHT + 1.9, one.at.z);
          return 3;
        }}
      />
    </>
  );
}

/** Sparkles from the clock when it is right, and from the platform when a train is just big enough. */
function StationSparkles() {
  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game === "chiming") {
          const y = CLOCK_TOWER_Y;
          if (event.type === "right") gold(CLOCK_TOWER.x, y, CLOCK_TOWER.z + 1.8);
          if (event.type === "finish") confetti(CLOCK_TOWER.x, y, CLOCK_TOWER.z + 1.8);
        }
        if (game === "coupling") {
          const at = trainSpot(STOPS.coupling, 0);
          if (event.type === "right") gold(at.x, RAIL_TOP + 2.8, at.z);
          if (event.type === "finish") confetti(at.x - 4, RAIL_TOP + 2.8, at.z);
        }
      }),
    [],
  );
  return null;
}
const CLOCK_TOWER_Y = BASE_HEIGHT + TOWER_SIZE.clock.y;

// ---------------------------------------------------------------------------
// The branch line
// ---------------------------------------------------------------------------

/** The big numbers over the halts while a parcel is sent. */
const BIG_SIGN = { y: BASE_HEIGHT + 3.4, size: 3.6 } as const;

/** How far behind its engine the parcel's truck is. */
const TRUCK_BACK = ENGINE_SIZE.back + 0.08 + GOODS.pitch / 2;

/** Angus's parcel train, the arrows laid at the points and a ring where the next one goes, the trestle on a closed line, and a halo round the halt the parcel is for. */
function RoutePieces() {
  const kit = useKit(() => ({ arrow: buildArrow(), closed: buildClosed(), truck: buildPostTruck(), parcel: buildParcel(), ring: buildRing(2.4) }));
  const halt = () => {
    const state = gameOn("routing");
    return state ? HALT_BOARDS[haltNumber(state.halt) - 1] : null;
  };
  useEffect(
    () =>
      gameEvents.on("activity-event", ({ game, event }) => {
        if (game !== "routing" || (event.type !== "right" && event.type !== "finish")) return;
        const board = halt();
        if (board) (event.type === "right" ? gold : confetti)(board.x, BASE_HEIGHT + 3, board.z + 1);
      }),
    [],
  );
  const behind = () => {
    const state = gameOn("routing");
    return state ? parcelSpot(state, TRUCK_BACK) : null;
  };
  return (
    <>
      <Moving
        geometry={kit.arrow}
        most={6}
        fill={(put) => {
          const state = gameOn("routing");
          if (state) for (const at of arrowPlaces(state)) put(at.x, RAIL_TOP + 0.12, at.z, at.yaw, 2.2);
          // Driving about between the games, the way the points ahead are set.
          const { drive, activity } = useGameStore.getState();
          const points = !activity && drive?.engine && drive.mode === "driving" ? pointsShown(drive.engine) : null;
          if (points) put(points.x, RAIL_TOP + 0.12, points.z, points.yaw, 1.8);
        }}
      />
      <Moving
        geometry={kit.ring}
        most={1}
        fill={(put) => {
          const state = gameOn("routing");
          const at = state?.phase === "plan" ? nextPoints(state) : null;
          if (at) put(at.x, RAIL_TOP + 0.1, at.z, 0, 1 + 0.08 * Math.sin(runtime.time * 4));
        }}
      />
      <Moving
        geometry={kit.closed}
        most={1}
        fill={(put) => {
          const at = closedPlace(gameOn("routing")?.shut ?? null);
          // It faces the camera more than the line, so that it is seen for what it is.
          if (at) put(at.x, BASE_HEIGHT + 0.1, at.z, 0, 1.7);
        }}
      />
      <Moving
        geometry={kit.truck}
        most={1}
        castShadow
        fill={(put) => {
          const at = behind();
          if (at) put(at.x, RAIL_TOP, at.z, at.yaw);
        }}
      />
      <Moving
        geometry={kit.parcel}
        most={1}
        castShadow
        fill={(put) => {
          const at = behind();
          if (at) put(at.x, RAIL_TOP + GOODS.floor, at.z, at.yaw, 1.4);
        }}
      />
      <Halo
        spot={(out) => {
          const board = halt();
          if (!board) return null;
          out.set(board.x, BIG_SIGN.y, board.z - 0.4);
          return 9;
        }}
      />
      <Plates
        most={HALT_BOARDS.length}
        round
        fill={(put) => {
          // Seen from as far as this the halts' own signs are too small to read, so big ones stand over them.
          if (gameOn("routing")) for (const board of HALT_BOARDS) put(String(board.number), board.x, BIG_SIGN.y, board.z + 0.2, 0, BIG_SIGN.size, -0.5);
        }}
      />
    </>
  );
}

/** What the railway's six games are played with. */
export function GamePieces() {
  return (
    <group name="the railway's games">
      <PlatformTrains />
      <YardPieces />
      <LinePieces />
      <BoardPieces />
      <StationSparkles />
      <RoutePieces />
    </group>
  );
}
