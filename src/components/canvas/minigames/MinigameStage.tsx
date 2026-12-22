"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { clamp, expDamp } from "@/game/core/math";
import {
  MINIGAMES,
  STAGE_MILO,
  layoutStage,
  meansTarget,
  nearestOnSegment,
  stageShape,
  targetDistance,
  targetFocusX,
  type StageLayout,
  type StagePoint,
  type StageShape,
} from "@/game/logic/minigames";
import type { SortItem, SortTarget } from "@/game/logic/sortingGame";
import { useGameStore, type MinigameSession } from "@/game/state/gameStore";
import { requestTeleport, runtime } from "@/game/state/runtime";
import type { StageSpec } from "@/game/world/types";
import { spawnBurst } from "../effects/particleBus";
import { getHaloMaterial, solidMaterial } from "../lib/materials";
import { useSceneWorld } from "../lib/sceneWorld";
import { MAT_TOP } from "../world/PlayMats";
import { itemGeometry, restPose, sparkleColor, targetGeometry } from "./pieces";
import { DINO_THICKNESS } from "./valleyPieces";

/** How high a held piece floats above the mat. */
const HOLD_HEIGHT = 0.5;
const DRAG_HEIGHT = 1.0;
/** How high a wooden dinosaur lifts while it rolls over, so it never dips into the mat. */
const ROLL_HEIGHT = 0.7;
/** A dragged piece dropped this close to its target counts as "on it". */
const DROP_RADIUS = 1.15;
/** Pointer travel, in pixels, before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD = 9;
const POP_IN_SECONDS = 0.4;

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
}

const hitMaterial = new THREE.MeshBasicMaterial();
/**
 * What a finger can press, a little bigger than what is drawn. Pieces get a
 * ball: seen from the camera above, a tall shape would reach over the basket
 * behind it and catch presses meant for the basket.
 */
const itemHitGeometry = new THREE.SphereGeometry(0.66, 12, 8);
const ITEM_HIT_HEIGHT = 0.4;
const targetHitGeometry = new THREE.CylinderGeometry(0.92, 0.92, 1.3, 12);
const TARGET_HIT_HEIGHT = 0.5;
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
const ringGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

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
  selected: boolean;
  drag: RefObject<DragState>;
  onPress: (item: SortItem, event: ThreeEvent<PointerEvent>) => void;
}

function Item({ item, index, game, home, rest, selected, drag, onPress }: ItemProps) {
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
    size: 1,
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
    const feedback = liveSession()?.feedback;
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
    const swell = pop < 1 ? Math.sin(pop * Math.PI) * 0.25 : 0;
    const born = popIn((t - s.bornAt) / POP_IN_SECONDS);
    g.visible = t >= s.bornAt;
    g.position.set(s.x + wobble * 0.16, s.y, s.z);
    g.rotation.set(0, selected && !dragging ? Math.sin(t * 3) * 0.18 : 0, wobble * 0.28);
    s.size = expDamp(s.size, rest ? rest.scale : selected || dragging ? 1.1 : 1, 10, dt);
    g.scale.setScalar(Math.max(0.001, born * (1 + swell) * s.size));
    // A fish tips over on its way in, and ends nose down with its side to the camera.
    s.dive = expDamp(s.dive, rest?.noseDown ? 1 : 0, 9, dt);
    // A wooden dinosaur whose shadow looks the other way rolls over on its way there.
    s.flip = expDamp(s.flip, rest?.turnedOver ? 1 : 0, 7, dt);
    mesh.rotation.set(0, (-Math.PI / 2) * s.dive, (-Math.PI / 2) * s.dive + Math.PI * s.flip);
    mesh.position.y = DINO_THICKNESS * s.flip + Math.sin(s.flip * Math.PI) * ROLL_HEIGHT;
  });

  return (
    <group ref={group} position={[home.x, home.y, home.z]}>
      <mesh ref={piece} geometry={geometry} material={solidMaterial} castShadow />
      {!rest && (
        <mesh
          geometry={itemHitGeometry}
          material={hitMaterial}
          position={[0, ITEM_HIT_HEIGHT, 0]}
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
  drag: RefObject<DragState>;
  onPress: (target: SortTarget, event: ThreeEvent<PointerEvent>) => void;
}

function Target({ target, index, game, shape, drawn, position, drag, onPress }: TargetProps) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const geometry = targetGeometry(game, target);
  const long = drawn.targetReach > 0;
  const big = drawn.targetScale;
  const haloMaterial = useMemo(() => getHaloMaterial(), []);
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
    const halo = ring.current;
    if (!g || !halo) return;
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
    const over = d.itemId !== null && d.moved && targetDistance(drawn, position, d.x, d.z) < DROP_RADIUS;
    s.hover = expDamp(s.hover, over ? 1 : 0, 14, dt);
    // After a couple of misses, glow to show where the held piece belongs.
    const hinted = live?.status === "playing" && live.hint?.targetId === target.id;
    s.glow = expDamp(s.glow, hinted ? 1 : 0, 6, dt);

    const shake = clamp((t - s.shakeAt) / 0.5, 0, 1);
    const wobble = shake < 1 ? Math.sin(shake * Math.PI * 4) * (1 - shake) : 0;
    const bounce = clamp((t - s.bounceAt) / 0.4, 0, 1);
    const squash = bounce < 1 ? Math.sin(bounce * Math.PI) * 0.16 : 0;
    const born = popIn((t - s.bornAt) / POP_IN_SECONDS);
    const pulse = s.glow * (0.05 + Math.sin(t * 6) * 0.04);

    g.visible = t >= s.bornAt;
    g.position.set(position.x + wobble * 0.1, position.y, position.z);
    g.rotation.y = wobble * 0.22;
    const size = Math.max(0.001, born * (1 + s.hover * 0.07 + pulse)) * big;
    g.scale.set(size * (1 + squash * 0.5), size * (1 - squash), size * (1 + squash * 0.5));

    halo.visible = s.glow > 0.02;
    if (halo.visible) halo.scale.setScalar((3.4 + Math.sin(t * 6) * 0.35) * s.glow);
  });

  return (
    <group ref={group} position={[position.x, position.y, position.z]} scale={big}>
      <mesh geometry={geometry} material={solidMaterial} castShadow receiveShadow />
      {/* The glow marks the very spot the piece goes: the open place of a row, wherever that is. */}
      <mesh
        ref={ring}
        geometry={ringGeometry}
        material={haloMaterial}
        position={[targetFocusX(game, target), 0.03, 0]}
        visible={false}
        renderOrder={3}
      />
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
          position={[0, TARGET_HIT_HEIGHT, 0]}
          visible={false}
          userData={{ targetIndex: index }}
          onPointerDown={(event) => onPress(target, event)}
        />
      )}
    </group>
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
  });

  const targetPositions = useMemo(
    () => targets.map((_, i) => ({ x: stage.x + layout.targets[i].x, y: floor, z: stage.z + layout.targets[i].z })),
    [targets, layout, stage, floor],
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
        // Dropped: is it over one of the targets?
        let best = -1;
        let bestDistance = DROP_RADIUS;
        targetPositions.forEach((p, i) => {
          const distance = targetDistance(layout, p, d.x, d.z);
          if (distance < bestDistance) {
            best = i;
            bestDistance = distance;
          }
        });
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
  }, [targetPositions, layout]);

  useFrame(() => {
    const d = drag.current;
    if (d.itemId === null) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((d.clientX - rect.left) / rect.width) * 2 - 1, -((d.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    plane.constant = -(floor + DRAG_HEIGHT * 0.6);
    if (ray.ray.intersectPlane(plane, hit)) {
      d.x = hit.x;
      d.z = hit.z;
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
    d.wasSelected = current.selected === item.id;
    d.x = event.point.x;
    d.z = event.point.z;
    if (!d.wasSelected) game.selectItem(item.id);
  };

  const pressTarget = (target: SortTarget, event: ThreeEvent<PointerEvent>) => {
    const game = useGameStore.getState();
    const current = game.minigame;
    if (!current || current.status !== "playing" || !current.selected) return;
    event.stopPropagation();
    game.placeItem(current.selected, target.id);
  };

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
      {targets.map((target, i) => (
        <Target
          key={target.id}
          target={target}
          index={i}
          game={session.id}
          shape={shape}
          drawn={layout}
          position={targetPositions[i]}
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
