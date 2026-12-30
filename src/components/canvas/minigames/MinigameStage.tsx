"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clamp, expDamp } from "@/game/core/math";
import { partyHop } from "@/game/logic/matParty";
import {
  MINIGAMES,
  MAT_RADIUS,
  STAGE_MILO,
  dropTarget,
  layoutStage,
  meansTarget,
  nearestOnSegment,
  stageShape,
  targetFocusX,
  type StageLayout,
  type StagePoint,
  type StageShape,
} from "@/game/logic/minigames";
import { remainingItems, type SortItem, type SortTarget } from "@/game/logic/sortingGame";
import { gameEvents } from "@/game/state/events";
import { useGameStore, type MinigameSession } from "@/game/state/gameStore";
import { requestTeleport, runtime } from "@/game/state/runtime";
import { STAGE_PITCH } from "@/game/logic/stageShot";
import type { StageSpec } from "@/game/world/types";
import { spawnBurst } from "../effects/particleBus";
import { signMaterial, solidMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { MAT_TOP } from "../world/playMat";
import { Hops, MARK_COLOURS, arrowMark, arrowMaterial, helpBeat, markSpot, ringMark } from "./helpMarks";
import { itemGeometry, restPose, sparkleColor, targetGeometry } from "./pieces";
import { DINO_THICKNESS } from "./valleyPieces";

/** How high a held piece floats above the mat. */
const HOLD_HEIGHT = 0.5;
const DRAG_HEIGHT = 1.0;
/** How high a wooden dinosaur lifts while it rolls over, so it never dips into the mat. */
const ROLL_HEIGHT = 0.7;
/** Pointer travel, in pixels, before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 9;
const POP_IN_SECONDS = 0.4;
/** How high things hop: a piece that is meant, one that only joins in, and a place. */
const HOP = { piece: 0.42, small: 0.2, place: 0.24, party: 0.55 } as const;
/** From one hop of a wave to the next. */
const WAVE_APART = 0.11;
/** How long a piece sways as it is picked up. */
const SWAY_SECONDS = 0.6;

interface DragState {
  itemId: string | null;
  pointerId: number;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  moved: boolean;
  /** True if the item was already held when the press began (a second tap puts it down). */
  wasSelected: boolean;
  /** Where the pointer is over the mat, in world units. */
  x: number;
  z: number;
  /** The place the piece in the air is meant for just now, or -1. */
  over: number;
}

const hitMaterial = new THREE.MeshBasicMaterial();
/**
 * What a finger can press, a little bigger than what is drawn. Pieces get a
 * ball: seen from the camera above, a tall shape would reach over the basket
 * behind it and catch presses meant for the basket.
 */
const itemHitGeometry = new THREE.SphereGeometry(1, 12, 8);
const ITEM_HIT_HEIGHT = 0.4;
const TARGET_TOUCH = 0.92;
const targetHitGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
const TARGET_HIT = { height: 1.3, middle: 0.5 };
/**
 * A row of shells is pressed anywhere along its board. Its box is kept low:
 * the rows lie one behind the other, and a tall one would catch presses meant
 * for the row behind it.
 */
const ROW_HIT_HEIGHT = 0.25;
/** From back to front the box stays the same however big the row is drawn, so two rows' boxes never overlap. */
const ROW_HIT_DEPTH = 1.15;
/** One unit each way: every row stretches it over its own board. */
const rowHitGeometry = new THREE.BoxGeometry(1, 1, 1);
/** The whole rug, for a finger that comes down on the empty cloth. */
const matHitGeometry = new THREE.CircleGeometry(MAT_RADIUS, 32).rotateX(-Math.PI / 2);

const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pressPoint = new THREE.Vector3();
const pieceSpot = new THREE.Vector3();
const targetSpot = new THREE.Vector3();
const rowStart = new THREE.Vector3();
const rowEnd = new THREE.Vector3();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

/** The game as it is this instant; never a render behind, unlike props. */
const liveSession = () => useGameStore.getState().minigame;

/** Overshoots a little, then settles: the "pop" of a toy landing on the mat. */
function popIn(t: number): number {
  const k = clamp(t, 0, 1) - 1;
  return 1 + 2.2 * k * k * k + 1.2 * k * k;
}

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** How tall a toy stands. */
function tallness(geometry: THREE.BufferGeometry): number {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!.max.y;
}

/** Where, how big and which way up a piece ends once it is in its place. */
interface Rest extends Spot {
  scale: number;
  noseDown: boolean;
  turnedOver: boolean;
}

interface ItemProps {
  item: SortItem;
  index: number;
  game: MinigameSession["id"];
  home: Spot;
  /** How the item rests once placed, or null while it is still to be sorted. */
  rest: Rest | null;
  /** How the loose pieces are drawn on this screen. */
  drawn: Pick<StageLayout, "itemScale" | "itemTouch">;
  /** The camera looks from the side: a tall piece is pressed from its feet to its head. */
  sideways: boolean;
  selected: boolean;
  /** The place it is in, or null. */
  placedOn: string | null;
  hops: Hops;
  drag: RefObject<DragState>;
  onPress: (item: SortItem, event: ThreeEvent<PointerEvent>) => void;
}

function Item({ item, index, game, home, rest, drawn, sideways, selected, placedOn, hops, drag, onPress }: ItemProps) {
  const group = useRef<THREE.Group>(null);
  const piece = useRef<THREE.Mesh>(null);
  const geometry = itemGeometry(game, item);
  const state = useRef({
    x: home.x,
    y: home.y,
    z: home.z,
    bornAt: runtime.time + index * 0.05,
    serial: liveSession()?.feedback?.serial ?? 0,
    shakeAt: -10,
    popAt: -10,
    pickedAt: -10,
    wasHeld: false,
    size: drawn.itemScale,
    /** 0 lying on the mat .. 1 standing on its nose. */
    dive: 0,
    /** 0 the way up it started .. 1 turned over onto its other side. */
    flip: 0,
  });

  useFrame((_, rawDelta) => {
    const g = group.current;
    const mesh = piece.current;
    if (!g || !mesh) return;
    const dt = Math.min(rawDelta, 0.1);
    const s = state.current;
    const t = runtime.time;
    const d = drag.current;

    // --- React to the latest try ---
    const live = liveSession();
    const feedback = live?.feedback;
    if (feedback && feedback.serial !== s.serial) {
      s.serial = feedback.serial;
      if (feedback.itemId === item.id) {
        if (feedback.result === "wrong") s.shakeAt = t;
        else s.popAt = t;
      }
    }

    // --- Where should the piece be? ---
    const dragging = d.itemId === item.id && d.moved;
    let tx = home.x;
    let ty = home.y;
    let tz = home.z;
    let speed = 9;
    if (rest) {
      tx = rest.x;
      ty = rest.y;
      tz = rest.z;
      speed = 8;
    } else if (dragging) {
      tx = d.x;
      ty = home.y + DRAG_HEIGHT;
      tz = d.z;
      speed = 22;
    } else if (selected) {
      ty = home.y + HOLD_HEIGHT + Math.sin(t * 4 + index) * 0.06;
    }
    if (selected && !s.wasHeld) s.pickedAt = t;
    s.wasHeld = selected;
    s.x = expDamp(s.x, tx, speed, dt);
    s.z = expDamp(s.z, tz, speed, dt);
    // Pieces hop over to their basket in an arc.
    const travel = Math.hypot(tx - s.x, tz - s.z);
    const arc = rest ? Math.min(1.1, travel * 0.55) : 0;
    s.y = expDamp(s.y, ty + arc, rest ? 12 : speed, dt);

    // --- Draw ---
    const shake = clamp((t - s.shakeAt) / 0.55, 0, 1);
    const wobble = shake < 1 ? Math.sin(shake * Math.PI * 5) * (1 - shake) : 0;
    const pop = clamp((t - s.popAt) / 0.35, 0, 1);
    // Picked up, it sways a little, as if it were alive.
    const picked = clamp((t - s.pickedAt) / SWAY_SECONDS, 0, 1);
    const sway = picked < 1 ? Math.sin(picked * Math.PI * 4) * (1 - picked) * 0.2 : 0;
    // The piece that help is up for and its place move in one beat.
    const beat = !dragging && live?.status === "playing" && live.hint?.itemId === item.id ? helpBeat(t) * 0.26 : 0;
    const hop = hops.height(item.id, t) + (placedOn ? hops.height(placedOn, t) : 0) + beat;
    const swell = pop < 1 ? Math.sin(pop * Math.PI) * 0.25 : 0;
    const born = popIn((t - s.bornAt) / POP_IN_SECONDS);
    g.visible = t >= s.bornAt;
    g.position.set(s.x + wobble * 0.16, s.y + hop, s.z);
    g.rotation.set(0, selected && !dragging ? Math.sin(t * 3) * 0.18 : 0, wobble * 0.28 + sway);
    s.size = expDamp(s.size, rest ? rest.scale : drawn.itemScale * (selected || dragging ? 1.1 : 1), 10, dt);
    g.scale.setScalar(Math.max(0.001, born * (1 + swell) * s.size));
    // A fish tips over on its way in, and ends nose down with its side to the camera.
    s.dive = expDamp(s.dive, rest?.noseDown ? 1 : 0, 9, dt);
    // A wooden dinosaur whose shadow looks the other way rolls over on its way there.
    s.flip = expDamp(s.flip, rest?.turnedOver ? 1 : 0, 7, dt);
    mesh.rotation.set(0, (-Math.PI / 2) * s.dive, (-Math.PI / 2) * s.dive + Math.PI * s.flip);
    mesh.position.y = DINO_THICKNESS * s.flip + Math.sin(s.flip * Math.PI) * ROLL_HEIGHT;
  });

  // The hit area grows with the piece, so it is divided back down to the room the layout gives it.
  const touch = drawn.itemTouch / drawn.itemScale;
  const half = sideways ? Math.max(touch, tallness(geometry) / 2 + 0.1) : touch;

  return (
    <group ref={group} position={[home.x, home.y, home.z]}>
      <mesh ref={piece} geometry={geometry} material={solidMaterial} castShadow />
      {!rest && (
        <mesh
          geometry={itemHitGeometry}
          material={hitMaterial}
          position={[0, sideways ? Math.max(ITEM_HIT_HEIGHT, half - 0.1) : ITEM_HIT_HEIGHT, 0]}
          scale={[touch, half, touch]}
          visible={false}
          onPointerDown={(event) => onPress(item, event)}
          onPointerOver={() => {
            document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        />
      )}
    </group>
  );
}

interface TargetProps {
  target: SortTarget;
  index: number;
  game: MinigameSession["id"];
  shape: StageShape;
  /** How big the targets are drawn on this screen. */
  drawn: Pick<StageLayout, "targetScale" | "targetReach">;
  position: Spot;
  hops: Hops;
  drag: RefObject<DragState>;
  onPress: (target: SortTarget, event: ThreeEvent<PointerEvent>) => void;
}

function Target({ target, index, game, shape, drawn, position, hops, drag, onPress }: TargetProps) {
  const group = useRef<THREE.Group>(null);
  const geometry = targetGeometry(game, target);
  const long = drawn.targetReach > 0;
  const big = drawn.targetScale;
  const state = useRef({
    bornAt: runtime.time + index * 0.06,
    serial: liveSession()?.feedback?.serial ?? 0,
    shakeAt: -10,
    bounceAt: -10,
    hover: 0,
    glow: 0,
  });

  useFrame((_, rawDelta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDelta, 0.1);
    const s = state.current;
    const t = runtime.time;
    const live = liveSession();
    const d = drag.current;

    const feedback = live?.feedback;
    if (feedback && feedback.serial !== s.serial) {
      s.serial = feedback.serial;
      if (feedback.targetId === target.id) {
        if (feedback.result === "wrong") s.shakeAt = t;
        else s.bounceAt = t;
      }
    }

    // Swell a little while a piece is held over this target.
    const over = d.itemId !== null && d.moved && d.over === index;
    s.hover = expDamp(s.hover, over ? 1 : 0, 14, dt);
    // Help is up for this place: it moves in one beat with the piece that belongs in it.
    const hinted = live?.status === "playing" && live.hint?.targetId === target.id;
    s.glow = expDamp(s.glow, hinted ? 1 : 0, 6, dt);

    const shake = clamp((t - s.shakeAt) / 0.5, 0, 1);
    const wobble = shake < 1 ? Math.sin(shake * Math.PI * 4) * (1 - shake) : 0;
    const bounce = clamp((t - s.bounceAt) / 0.4, 0, 1);
    const squash = bounce < 1 ? Math.sin(bounce * Math.PI) * 0.16 : 0;
    const born = popIn((t - s.bornAt) / POP_IN_SECONDS);
    const pulse = s.glow * helpBeat(t) * 0.09;

    g.visible = t >= s.bornAt;
    g.position.set(position.x + wobble * 0.1, position.y + hops.height(target.id, t), position.z);
    g.rotation.y = wobble * 0.22;
    const size = Math.max(0.001, born * (1 + s.hover * 0.07 + pulse)) * big;
    g.scale.set(size * (1 + squash * 0.5), size * (1 - squash), size * (1 + squash * 0.5));
  });

  // Two places that stand close are each pressed on their own side of the middle between them.
  const touch = Math.min(TARGET_TOUCH, shape.targetSpacing / 2);
  const tall = shape.pitch === undefined ? TARGET_HIT.height : tallness(geometry) + 0.2;
  const middle = shape.pitch === undefined ? TARGET_HIT.middle : tall / 2;

  return (
    <group ref={group} position={[position.x, position.y, position.z]} scale={big}>
      <mesh geometry={geometry} material={solidMaterial} castShadow receiveShadow />
      {long ? (
        // The group grows with the row; the box is sized in steps of the mat, so it is divided back down.
        <mesh
          geometry={rowHitGeometry}
          material={hitMaterial}
          position={[0, ROW_HIT_HEIGHT / big, 0]}
          scale={[shape.targetWidth + 0.1 / big, (ROW_HIT_HEIGHT * 2) / big, ROW_HIT_DEPTH / big]}
          visible={false}
          userData={{ targetIndex: index }}
          onPointerDown={(event) => onPress(target, event)}
        />
      ) : (
        <mesh
          geometry={targetHitGeometry}
          material={hitMaterial}
          position={[0, middle, 0]}
          scale={[touch, tall, touch]}
          visible={false}
          userData={{ targetIndex: index }}
          onPointerDown={(event) => onPress(target, event)}
        />
      )}
    </group>
  );
}

interface MarksProps {
  session: MinigameSession;
  layout: StageLayout;
  /** How steeply the camera looks down: the arrow leans back to face it. */
  pitch: number;
  places: readonly Spot[];
  home: (point: StagePoint) => Spot;
}

/** The ring and the arrow that show where a piece belongs, and the ring round what the keyboard has chosen. */
function Marks({ session, layout, pitch, places, home }: MarksProps) {
  const ring = useRef<THREE.Mesh>(null);
  const arrow = useRef<THREE.Mesh>(null);
  const { items, targets } = session.sort.round;
  const playing = session.status === "playing";
  const spotOf = (id: string) => {
    const index = targets.findIndex((target) => target.id === id);
    return index < 0 ? null : { at: places[index], mark: markSpot(session.id, targets[index], layout) };
  };
  const help = playing && session.hint ? spotOf(session.hint.targetId) : null;
  const pick = playing && session.chosen ? spotOf(session.chosen) : null;
  const pickItem = playing && !pick ? items.findIndex((item) => item.id === session.chosen) : -1;

  useFrame(() => {
    if (!help || !ring.current || !arrow.current) return;
    const beat = helpBeat(runtime.time);
    const grow = 1 + beat * 0.1;
    ring.current.scale.set(help.mark.width * grow, 1, help.mark.depth * grow);
    arrow.current.position.y = help.at.y + help.mark.top + beat * 0.3;
  });

  const keys = ringMark(MARK_COLOURS.keys);
  return (
    <>
      {help && (
        <>
          <mesh ref={ring} geometry={ringMark(MARK_COLOURS.help)} material={signMaterial} position={[help.at.x + help.mark.x, help.at.y + help.mark.y, help.at.z + help.mark.z]} />
          <mesh ref={arrow} geometry={arrowMark()} material={arrowMaterial} renderOrder={5} position={[help.at.x + help.mark.x, help.at.y + help.mark.top, help.at.z + help.mark.z - help.mark.back]} rotation={[-pitch, 0, 0]} />
        </>
      )}
      {pick && (
        // Outside the ring of the help, where both are round one place.
        <mesh
          geometry={keys}
          material={signMaterial}
          position={[pick.at.x + pick.mark.x, pick.at.y + pick.mark.y + 0.005, pick.at.z + pick.mark.z]}
          scale={[pick.mark.width * (help ? 1.3 : 1), 1, pick.mark.depth * (help ? 1.3 : 1)]}
        />
      )}
      {pickItem >= 0 && (
        <mesh
          geometry={keys}
          material={signMaterial}
          position={[home(layout.items[pickItem]).x, home(layout.items[pickItem]).y + 0.03, home(layout.items[pickItem]).z]}
          scale={[layout.itemTouch, 1, layout.itemTouch]}
        />
      )}
    </>
  );
}

function Stage({ session, stage }: { session: MinigameSession; stage: StageSpec }) {
  const size = useThree((state) => state.size);
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const aspect = size.width / Math.max(1, size.height);
  const { items, targets } = session.sort.round;
  const floor = stage.y + MAT_TOP;

  const shape = stageShape(session.id);
  const layout = useMemo(
    () => layoutStage(targets.length, items.length, aspect, shape),
    [targets.length, items.length, aspect, shape],
  );
  const place = (point: StagePoint): Spot => ({ x: stage.x + point.x, y: floor, z: stage.z + point.z });

  const drag = useRef<DragState>({
    itemId: null,
    pointerId: -1,
    startX: 0,
    startY: 0,
    clientX: 0,
    clientY: 0,
    moved: false,
    wasSelected: false,
    x: 0,
    z: 0,
    over: -1,
  });
  const hops = useMemo(() => new Hops(), []);

  const targetPositions = useMemo(
    () => targets.map((_, i) => ({ x: stage.x + layout.targets[i].x, y: floor, z: stage.z + layout.targets[i].z })),
    [targets, layout, stage, floor],
  );

  /** The place that a piece let go at a point of the world is meant for, or -1. */
  const meantFor = useCallback(
    (itemId: string, x: number, z: number) => dropTarget(layout, layout.items[items.findIndex((item) => item.id === itemId)], x - stage.x, z - stage.z),
    [layout, items, stage],
  );

  // --- Dragging: follow the pointer across the mat until it lifts ---
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const d = drag.current;
      if (d.itemId === null || event.pointerId !== d.pointerId) return;
      d.clientX = event.clientX;
      d.clientY = event.clientY;
      if (Math.hypot(d.clientX - d.startX, d.clientY - d.startY) > DRAG_THRESHOLD) d.moved = true;
    };

    const finish = (event: PointerEvent, cancelled: boolean) => {
      const d = drag.current;
      if (d.itemId === null || event.pointerId !== d.pointerId) return;
      const itemId = d.itemId;
      const game = useGameStore.getState();
      if (d.moved && !cancelled) {
        // Dropped: which of the places is it meant for?
        const best = meantFor(itemId, d.x, d.z);
        const current = game.minigame;
        if (best >= 0 && current) game.placeItem(itemId, current.sort.round.targets[best].id);
      } else if (!d.moved && d.wasSelected) {
        // A second tap on the held piece puts it back down.
        game.selectItem(null);
      }
      d.itemId = null;
      d.moved = false;
      document.body.style.cursor = "";
    };

    const onUp = (event: PointerEvent) => finish(event, false);
    const onCancel = (event: PointerEvent) => finish(event, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.body.style.cursor = "";
    };
  }, [meantFor]);

  useFrame((_, rawDelta) => {
    useGameStore.getState().tickMinigame(Math.min(rawDelta, 0.1));
    const d = drag.current;
    if (d.itemId === null) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((d.clientX - rect.left) / rect.width) * 2 - 1, -((d.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    plane.constant = -(floor + DRAG_HEIGHT * 0.6);
    if (ray.ray.intersectPlane(plane, hit)) {
      d.x = hit.x;
      d.z = hit.z;
      d.over = d.moved ? meantFor(d.itemId, d.x, d.z) : -1;
    }
  });

  /** Where a point of the world appears on the canvas, in pixels. */
  const toScreen = (out: THREE.Vector3) => {
    out.project(camera);
    out.set((out.x * 0.5 + 0.5) * size.width, (0.5 - out.y * 0.5) * size.height, 0);
    return out;
  };
  const onScreen = (object: THREE.Object3D, out: THREE.Vector3) => toScreen(object.getWorldPosition(out));

  /** The spot of a target that a press is measured against: its middle, or for a long row the nearest point along it. */
  const targetOnScreen = (index: number, hitArea: THREE.Object3D, press: THREE.Vector3, out: THREE.Vector3) => {
    const p = targetPositions[index];
    if (layout.targetReach === 0 || !p) return onScreen(hitArea, out);
    toScreen(rowStart.set(p.x - layout.targetReach, p.y + ROW_HIT_HEIGHT, p.z));
    toScreen(rowEnd.set(p.x + layout.targetReach, p.y + ROW_HIT_HEIGHT, p.z));
    const nearest = nearestOnSegment(press, rowStart, rowEnd);
    return out.set(nearest.x, nearest.y, 0);
  };

  const pressItem = (item: SortItem, event: ThreeEvent<PointerEvent>) => {
    const game = useGameStore.getState();
    const current = game.minigame;
    if (!current || current.status !== "playing" || item.id in current.sort.placed) return;
    event.stopPropagation();

    // The held piece floats, and can hang right in front of a target. A press
    // that goes through both belongs to whichever middle the finger is nearer.
    if (current.selected === item.id) {
      const behind = event.intersections.find((entry) => typeof entry.eventObject.userData.targetIndex === "number");
      const targetIndex = behind ? (behind.eventObject.userData.targetIndex as number) : -1;
      const target = current.sort.round.targets[targetIndex];
      if (behind && target) {
        pressPoint.set((event.pointer.x * 0.5 + 0.5) * size.width, (0.5 - event.pointer.y * 0.5) * size.height, 0);
        onScreen(event.eventObject, pieceSpot);
        if (meansTarget(pressPoint, pieceSpot, targetOnScreen(targetIndex, behind.eventObject, pressPoint, targetSpot))) {
          game.placeItem(item.id, target.id);
          return;
        }
      }
    }

    const d = drag.current;
    d.itemId = item.id;
    d.pointerId = event.pointerId;
    d.startX = d.clientX = event.nativeEvent.clientX;
    d.startY = d.clientY = event.nativeEvent.clientY;
    d.moved = false;
    d.over = -1;
    d.wasSelected = current.selected === item.id;
    d.x = event.point.x;
    d.z = event.point.z;
    if (!d.wasSelected) game.selectItem(item.id);
  };

  /** Some things hop one after another, the first of them after `wait` seconds. */
  const wave = useCallback(
    (all: readonly { id: string }[], high: number, wait = 0) => {
      const now = runtime.time;
      all.forEach(({ id }, i) => hops.start(id, now + wait + i * WAVE_APART, high, now));
    },
    [hops],
  );
  const loose = () => {
    const sort = liveSession()?.sort;
    return sort ? remainingItems(sort) : [];
  };

  const pressTarget = (target: SortTarget, event: ThreeEvent<PointerEvent>) => {
    const game = useGameStore.getState();
    const current = game.minigame;
    if (!current || current.status !== "playing") return;
    event.stopPropagation();
    if (current.selected) {
      game.placeItem(current.selected, target.id);
      return;
    }
    // Nothing in hand: the place says hello, and then the pieces show that it is one of them that comes first.
    wave([target], HOP.place);
    wave(loose(), HOP.piece, 0.25);
    game.touchMat("place");
  };

  /** A finger on the empty cloth: whatever is wanted next makes a small wave. */
  const pressMat = (event: ThreeEvent<PointerEvent>) => {
    const game = useGameStore.getState();
    const current = game.minigame;
    // Something nearer the camera, the friend for one, may be meant.
    if (!current || current.status !== "playing" || event.intersections[0]?.eventObject !== event.eventObject) return;
    event.stopPropagation();
    wave(current.selected ? targets : loose(), HOP.small);
    game.touchMat("mat");
  };

  // --- What hops by itself: a piece and its place while a child only looks, the loose pieces as the task is said, and what the keyboard has chosen ---
  const { nudge, chosen, party } = session;
  useEffect(() => {
    if (nudge) wave([{ id: nudge.itemId }], HOP.piece);
    if (nudge) wave([{ id: nudge.targetId }], HOP.place);
  }, [nudge, wave]);
  useEffect(() => {
    if (chosen) wave([{ id: chosen }], HOP.place);
  }, [chosen, wave]);
  useEffect(
    () =>
      gameEvents.on("minigame-again", ({ asked }) => {
        const sort = liveSession()?.sort;
        if (asked && sort) wave(remainingItems(sort), HOP.small);
      }),
    [wave],
  );

  // --- The party: each piece hops in its place, and a touch anywhere brings the button ---
  const { placed } = session.sort;
  useEffect(() => {
    if (!party) return;
    const now = runtime.time;
    Object.keys(placed).forEach((id, order, all) => hops.start(id, now + partyHop(order, all.length), HOP.party, now));
    const hurry = () => useGameStore.getState().hurryParty();
    window.addEventListener("pointerdown", hurry);
    return () => window.removeEventListener("pointerdown", hurry);
  }, [party, placed, hops]);

  // --- Sparkles for every piece that finds its place ---
  const lastSerial = useRef(session.feedback?.serial ?? 0);
  useEffect(() => {
    const feedback = session.feedback;
    if (!feedback || feedback.serial === lastSerial.current) return;
    lastSerial.current = feedback.serial;
    if (feedback.result !== "correct") return;
    const index = targets.findIndex((target) => target.id === feedback.targetId);
    const p = targetPositions[index];
    if (!p) return;
    spawnBurst({
      x: p.x + targetFocusX(session.id, targets[index]) * layout.targetScale,
      y: p.y + 0.9,
      z: p.z,
      count: 12,
      colors: [sparkleColor(session.id, targets[index].kind), "#ffffff", "#ffd84a"],
      speed: 2.8,
      lift: 2.6,
      life: 0.8,
      size: 0.24,
    });
    if (session.status !== "playing") {
      spawnBurst({ x: stage.x, y: floor + 1.2, z: stage.z, count: 30, speed: 5, lift: 4, life: 1.3, size: 0.32 });
    }
  }, [session.feedback, session.status, session.id, targets, targetPositions, layout, stage, floor]);

  // How many pieces each target already holds, so they settle side by side.
  const placedOrder = Object.keys(session.sort.placed);
  const restFor = (item: SortItem): Rest | null => {
    const targetId = session.sort.placed[item.id];
    if (!targetId) return null;
    const index = targets.findIndex((target) => target.id === targetId);
    const base = targetPositions[index];
    const slot = placedOrder.filter((id) => session.sort.placed[id] === targetId).indexOf(item.id);
    const sharing = items.filter((other) => other.kind === item.kind).length;
    const pose = restPose(session.id, targets[index], slot, sharing);
    // A piece settles on its target as that target is drawn: bigger on a bigger row.
    const big = layout.targetScale;
    return { ...pose, x: base.x + pose.x * big, y: base.y + pose.y * big, z: base.z + pose.z * big, scale: pose.scale * big };
  };

  return (
    <>
      <mesh geometry={matHitGeometry} material={hitMaterial} position={[stage.x, floor, stage.z]} visible={false} onPointerDown={pressMat} />
      <Marks session={session} layout={layout} pitch={shape.pitch ?? (aspect < 1 ? STAGE_PITCH.upright : STAGE_PITCH.wide)} places={targetPositions} home={place} />
      {targets.map((target, i) => (
        <Target
          key={target.id}
          target={target}
          index={i}
          game={session.id}
          shape={shape}
          drawn={layout}
          position={targetPositions[i]}
          hops={hops}
          drag={drag}
          onPress={pressTarget}
        />
      ))}
      {items.map((item, i) => (
        <Item
          key={item.id}
          item={item}
          index={i}
          game={session.id}
          home={place(layout.items[i])}
          rest={restFor(item)}
          drawn={layout}
          sideways={shape.pitch !== undefined}
          placedOn={session.sort.placed[item.id] ?? null}
          hops={hops}
          selected={session.selected === item.id}
          drag={drag}
          onPress={pressItem}
        />
      ))}
    </>
  );
}

/**
 * The toys on the play mat while a mini-game is on. Pieces can be tapped and
 * then tapped onto a target, or simply dragged there.
 */
export function MinigameStage() {
  const world = useSceneWorld();
  const session = useGameStore((state) => state.minigame);
  const id = session?.id ?? null;
  // The friend who runs this game, if they live in the world being shown.
  const host = id ? world.npcs.find((npc) => npc.id === MINIGAMES[id].host) : undefined;

  const stage = host?.stage;
  // Milo hops over to stand beside his friend and watch.
  useEffect(() => {
    if (stage) requestTeleport({ x: stage.x + STAGE_MILO.x, z: stage.z + STAGE_MILO.z, yaw: 0 });
  }, [stage]);

  if (!session || !stage) return null;
  // A fresh set of pieces for every round.
  return <Stage key={`${session.id}-${session.round}`} session={session} stage={stage} />;
}
