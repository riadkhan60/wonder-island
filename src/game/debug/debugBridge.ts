/**
 * A small window into the running game for automated play-testing and
 * debugging. Only switched on in development, or with `?debug` in the address.
 */
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { holdJump, input, queueJump } from "@/game/input/input";
import { layoutStage, MINIGAMES, stageShape } from "@/game/logic/minigames";
import { useAlbum } from "@/game/state/album";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { usePhotoStore } from "@/game/state/photos";
import { useProgressStore } from "@/game/state/progressStore";
import { requestTeleport, runtime } from "@/game/state/runtime";
import { useSettingsStore } from "@/game/state/settingsStore";
import { ALL_WORLDS, activeWorld } from "@/game/world/worlds";

/** What the last drawn frame cost, for checking the picture-quality tiers. */
export interface FrameStats {
  /** Canvas pixels per CSS pixel. */
  pixelRatio: number;
  shadows: boolean;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/** Just enough of the 3D view for test scripts to find things on screen and measure a frame. */
interface DebugView {
  /** Turns a point in the world into CSS pixel coordinates on the page. */
  project: (x: number, y: number, z: number) => { x: number; y: number };
  /** Where the camera is, which way it looks, and how far down, in radians. */
  camera: () => { x: number; y: number; z: number; yaw: number; down: number };
  stats: () => FrameStats;
  /** Every mesh in the scene with its triangles (all copies together) and its number of copies, heaviest first, and how many of them are drawn for the picture and for the sun's shadows. */
  breakdown: () => { name: string; triangles: number; meshes: number; picture: number; shadow: number }[];
  /** Whether anything has been got ready beside the game just now: leaves and grass after a landing, or the racers of the Cup. */
  busy: () => boolean;
}

let view: DebugView | null = null;

/** The 3D scene hands over its camera so scripts can click on things in the world. */
export function registerDebugView(next: DebugView | null): void {
  view = next;
}

interface WalkOptions {
  run?: boolean;
  /** Stop when this close to the target. */
  within?: number;
  /** Give up after this many seconds. */
  timeout?: number;
  /** Hop whenever Milo stops making progress (for climbing onto things). */
  hop?: boolean;
}

/**
 * Steers Milo towards a point by pushing the virtual joystick, exactly as a
 * player would. Resolves true if he arrives.
 */
function walkTo(x: number, z: number, options: WalkOptions = {}): Promise<boolean> {
  const { run = true, within = 0.5, timeout = 30, hop = false } = options;
  const started = performance.now();
  let lastProgress = performance.now();
  let best = Infinity;
  return new Promise((resolve) => {
    const tick = () => {
      const p = runtime.player;
      const dx = x - p.x;
      const dz = z - p.z;
      const distance = Math.hypot(dx, dz);
      const elapsed = (performance.now() - started) / 1000;
      if (distance <= within || elapsed > timeout) {
        input.stick.x = 0;
        input.stick.y = 0;
        resolve(distance <= within);
        return;
      }
      if (distance < best - 0.05) {
        best = distance;
        lastProgress = performance.now();
      } else if (hop && performance.now() - lastProgress > 350) {
        queueJump();
        lastProgress = performance.now();
      }
      // World direction -> joystick direction for the current camera.
      const sin = Math.sin(runtime.camera.yaw);
      const cos = Math.cos(runtime.camera.yaw);
      const wx = dx / distance;
      const wz = dz / distance;
      const strength = run ? 1 : 0.6;
      input.stick.x = (-cos * wx + sin * wz) * strength;
      input.stick.y = (sin * wx + cos * wz) * strength;
      window.setTimeout(tick, 30);
    };
    tick();
  });
}

export function installDebugBridge(): () => void {
  if (typeof window === "undefined") return () => {};
  const enabled = process.env.NODE_ENV !== "production" || new URLSearchParams(window.location.search).has("debug");
  if (!enabled) return () => {};

  const bridge = {
    game: useGameStore,
    progress: useProgressStore,
    settings: useSettingsStore,
    /** The photographs of Photo Flight that have been developed. */
    photos: usePhotoStore,
    album: useAlbum,
    runtime,
    input,
    events: gameEvents,
    /** The world Milo is in right now: its stars, friends, steps, heights and so on. */
    get world() {
      return activeWorld();
    },
    /** Where he walks about: that world, or a place of the last chapter with friends, heights and a balloon of its own. */
    get place() {
      const stage = useGameStore.getState().chapter?.stage;
      return stage === "party" ? PARTY_WORLD : stage === "field" ? FIELD_WORLD : activeWorld();
    },
    worlds: ALL_WORLDS,
    /** Every game of every world by its id: whose it is, and what it is called. */
    games: MINIGAMES,
    teleport: requestTeleport,
    jump: queueJump,
    /** Holds the jump button down (true) or lets it go (false): under the sea, that is how Milo swims up. */
    holdJump,
    walkTo,
    layoutStage,
    stageShape,
    /** Where a point in the world appears on the page, in CSS pixels. */
    project: (x: number, y: number, z: number) => view?.project(x, y, z) ?? null,
    /** Where the camera is and how it is turned in the last frame, whatever it is looking at. */
    camera: () => view?.camera() ?? null,
    /** What the last frame cost to draw. */
    stats: () => view?.stats() ?? null,
    breakdown: () => view?.breakdown() ?? [],
    /** Whether anything is still got ready beside the game, so that more will be drawn in a while than is now. */
    busy: () => view?.busy() ?? false,
    /** A compact picture of where things stand, for test scripts. */
    snapshot: () => {
      const game = useGameStore.getState();
      const { progress, world } = useProgressStore.getState();
      const p = runtime.player;
      return {
        phase: game.phase,
        world,
        worldReady: game.worldReady,
        panel: game.panel,
        dialog: game.dialog ? { speaker: game.dialog.script.speaker, index: game.dialog.index } : null,
        minigame: game.minigame ? { id: game.minigame.id, round: game.minigame.round, status: game.minigame.status } : null,
        nearbyNpc: game.nearbyNpc,
        nearBalloon: game.nearBalloon,
        nearbyJob: game.nearbyJob,
        nearMusic: game.nearMusic,
        tune: game.tune ? { phase: game.tune.phase, round: game.tune.round, notes: [...game.tune.notes], index: game.tune.index, plays: game.tune.plays } : null,
        celebrations: game.celebrations.length,
        player: {
          x: +p.x.toFixed(3),
          y: +p.y.toFixed(3),
          z: +p.z.toFixed(3),
          yaw: +p.yaw.toFixed(3),
          speed: +p.speed.toFixed(3),
          grounded: p.grounded,
          inWater: p.inWater,
        },
        ground: +activeWorld().groundHeight(p.x, p.z).toFixed(3),
        progress,
      };
    },
  };
  (window as unknown as { __WONDER__?: typeof bridge }).__WONDER__ = bridge;
  return () => {
    delete (window as unknown as { __WONDER__?: typeof bridge }).__WONDER__;
  };
}
