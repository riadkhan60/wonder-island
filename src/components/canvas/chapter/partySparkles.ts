/** Where it sparkles at the party, at what has just happened: over whoever says their name, at the star when Milo is there, and all about when everybody is in the picture. */
import { isGuestWorld, passenger } from "@/game/chapter/cast";
import type { PartyEvent } from "@/game/chapter/party";
import { PARTY_START } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import type { Burst } from "../effects/particleBus";
import { RAINBOW, STAR as GOLD } from "../lib/palette";
import { chapterView } from "./chapterView";
import { TINTS } from "./palette";

type Sparkles = Partial<Burst> & Pick<Burst, "x" | "y" | "z">;

const HELLO = { count: 7, speed: 1.6, lift: 2.2, gravity: 3.4, life: 0.8, size: 0.16 } as const;
const GLITTER = { count: 26, colors: [GOLD.glow, GOLD.body, "#ffffff"], speed: 4, lift: 3, gravity: 5, life: 1, size: 0.26 } as const;
const CONFETTI = { count: 24, colors: RAINBOW, speed: 7, lift: 6, gravity: 5, life: 2, size: 0.34 } as const;
/** From where the confetti comes: from both ends of the great cloud, and over its middle. */
const FROM = [
  { x: -12, y: 8, z: -8 },
  { x: 0, y: 15, z: -14 },
  { x: 12, y: 8, z: -8 },
] as const;

export function partySparkles(event: PartyEvent): Sparkles[] {
  switch (event.type) {
    case "hello": {
      const person = chapterView.people.find(({ who }) => who === event.who);
      if (!person) return [];
      const who = passenger(event.who);
      const tint = isGuestWorld(who.world) ? TINTS[who.world] : GOLD.body;
      return [{ x: person.x, y: person.y + sizeOf(who).tall + 0.35, z: person.z, ...HELLO, colors: [tint, "#ffffff", GOLD.glow] }];
    }
    case "smile":
      return [{ x: STAR.x, y: PARTY_START.y + 2.6, z: STAR.z, ...GLITTER }];
    case "click":
      return event.n === 2 ? FROM.map((at) => ({ ...at, ...CONFETTI })) : [];
    default:
      return [];
  }
}
