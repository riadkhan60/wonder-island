/**
 * What the things on an island sound like when Milo bumps into them. All of
 * them are sounds that are there for something else as well, played softly.
 */
import { kindsPutOn, type ToyKind } from "@/game/world/toys";
import type { WorldId } from "@/game/world/types";
import type { SfxId } from "./audio";

export const TOY_SOUNDS: Record<ToyKind, { sound: SfxId; rate: number; volume: number }> = {
  wood: { sound: "knock", rate: 1, volume: 0.6 },
  stone: { sound: "knock", rate: 0.72, volume: 0.5 },
  metal: { sound: "clunk", rate: 1.3, volume: 0.5 },
  bell: { sound: "ding", rate: 0.8, volume: 0.55 },
  crystal: { sound: "chime", rate: 1, volume: 0.6 },
  soft: { sound: "pat", rate: 0.9, volume: 0.6 },
  hollow: { sound: "bonk", rate: 1.1, volume: 0.7 },
  snow: { sound: "crunch", rate: 0.85, volume: 0.9 },
  sand: { sound: "sand", rate: 0.85, volume: 0.9 },
  leaf: { sound: "rustle", rate: 1, volume: 0.8 },
  tree: { sound: "rustle", rate: 0.8, volume: 0.9 },
  water: { sound: "splash", rate: 1.1, volume: 0.7 },
  bubble: { sound: "bubble", rate: 1.1, volume: 0.6 },
  shiny: { sound: "chime", rate: 1.5, volume: 0.45 },
  robot: { sound: "beepboop", rate: 1, volume: 0.6 },
  drum: { sound: "drum", rate: 1, volume: 0.7 },
};

/** The sounds of what was put on an island by hand; a boulder or a crate sounds like one of these. */
export const toySounds = (world: WorldId): SfxId[] => [...new Set([...kindsPutOn(world)].map((kind) => TOY_SOUNDS[kind].sound))];
