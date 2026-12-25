/** Where it sparkles in Friendship Field, at what has just happened: over whoever says hello, over all of them when they cheer, rosy round a hug, and a few petals at Milo's feet as flowers open there. */
import { isGuestWorld, passenger } from "@/game/chapter/cast";
import type { FieldEvent } from "@/game/chapter/field";
import { sizeOf } from "@/game/chapter/sizes";
import type { Point3 } from "@/game/world/types";
import type { Burst } from "../effects/particleBus";
import { RAINBOW, STAR as GOLD } from "../lib/palette";
import { chapterView } from "./chapterView";
import { TINTS } from "./palette";

type Sparkles = Partial<Burst> & Pick<Burst, "x" | "y" | "z">;

/** Where Milo is, and what colour the flowers there have. */
export interface Here {
  milo: Point3;
  flower: string;
}

const HELLO = { count: 7, speed: 1.6, lift: 2.2, gravity: 3.4, life: 0.8, size: 0.16 } as const;
const CONFETTI = { count: 24, colors: RAINBOW, speed: 6, lift: 6, gravity: 5, life: 1.8, size: 0.3 } as const;
/** From where round Milo the confetti comes, and how high up. */
const FROM = [
  { x: 0, y: 3.4, z: 0 },
  { x: -5.4, y: 2.8, z: 3 },
  { x: 5.4, y: 2.8, z: 3 },
] as const;
const ROSY = { count: 20, colors: ["#ff8fb4", "#ffd3e0", "#ffffff"], speed: 2.6, lift: 1.4, gravity: 0.4, life: 1.9, size: 0.24 } as const;
const PETALS = { count: 4, speed: 1.1, lift: 1.9, gravity: 2.6, life: 0.9, size: 0.17 } as const;
/** So far from him the petals fly up: each time further round him, by the golden angle. */
const ROUND = { far: 1.3, turn: 2.399963 } as const;

export function fieldSparkles(event: FieldEvent, { milo, flower }: Here): Sparkles[] {
  const confetti = () => FROM.map(({ x, y, z }) => ({ x: milo.x + x, y: milo.y + y, z: milo.z + z, ...CONFETTI }));
  switch (event.type) {
    case "hello": {
      const person = chapterView.people.find(({ who }) => who === event.who);
      if (!person) return [];
      const who = passenger(event.who);
      const tint = isGuestWorld(who.world) ? TINTS[who.world] : GOLD.body;
      return [{ x: person.x, y: person.y + sizeOf(who).tall + 0.35, z: person.z, ...HELLO, colors: [tint, "#ffffff", GOLD.glow] }];
    }
    case "all-here":
    case "paints":
      return confetti();
    case "calls":
      if (event.call === "hug") return [{ x: milo.x, y: milo.y + 1.5, z: milo.z, ...ROSY }];
      return event.call === "hooray" ? confetti() : [];
    case "blooms": {
      const way = event.n * ROUND.turn;
      return [{ x: milo.x + ROUND.far * Math.cos(way), y: milo.y + 0.3, z: milo.z + ROUND.far * Math.sin(way), ...PETALS, colors: [flower, flower, "#ffffff"] }];
    }
    default:
      return [];
  }
}
