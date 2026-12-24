/** Where it sparkles on the flight over the sea, at what has just happened: a snore that pops, a little one safe in its cup, an island all together, the great cloud with its eyes open. */
import { littleOnesOf } from "@/game/chapter/adrift";
import type { SeaEvent } from "@/game/chapter/rescue";
import { snoreAt } from "@/game/chapter/snores";
import { isletOf } from "@/game/chapter/sea";
import type { Burst } from "../effects/particleBus";
import { RAINBOW } from "../lib/palette";
import { GLIDER_SEATS } from "../worlds/airfield/planes";
import { placePoint, type Place } from "../worlds/peaks/rides";
import { chapterView } from "./chapterView";
import { GREAT_BLANKET } from "./clouds";
import { SNORES, TINTS } from "./palette";

type Sparkles = Partial<Burst> & Pick<Burst, "x" | "y" | "z">;

/** They are seen from further off than anywhere else in the game, and are bigger for it. */
const POP = { count: 14, colors: [SNORES.tint, SNORES.rim, "#ffffff"], speed: 5, lift: 2, gravity: 3, life: 0.8, size: 0.42 } as const;
const CAUGHT = { count: 9, speed: 2.4, lift: 2, gravity: 4, life: 0.7, size: 0.2 } as const;
const CONFETTI = { colors: RAINBOW, speed: 7, lift: 6, gravity: 6, life: 1.7, size: 0.4 } as const;

/** What sparkles for an event, `now`, with Buttercup drawn at `place`. */
export function seaSparkles(event: SeaEvent, now: number, place: Place): Sparkles[] {
  switch (event.type) {
    case "pop":
      return [{ ...snoreAt(event.world, event.snore, now), ...POP }];
    case "caught": {
      const cup = littleOnesOf(event.world).findIndex(({ id }) => id === event.who);
      const [x, y, z] = GLIDER_SEATS[cup];
      return [{ ...placePoint(place, [x, y + 0.3, z]), ...CAUGHT, colors: [TINTS[event.world], "#ffffff", "#fff2a6"] }];
    }
    case "together": {
      const cloud = chapterView.clouds.find(({ world }) => world === event.world) ?? isletOf(event.world);
      const y = "y" in cloud ? cloud.y : place.y;
      return [
        { x: cloud.x, y: y + 4.5, z: cloud.z, ...CONFETTI, count: 34 },
        { x: place.x, y: place.y + 2.4, z: place.z, ...CONFETTI, count: 16, speed: 5 },
      ];
    }
    case "opens": {
      const [face] = GREAT_BLANKET;
      return [-1, 1].map((side) => ({ x: side * 9, y: face.y + 14, z: face.z + 4, ...CONFETTI, count: 26 }));
    }
    default:
      return [];
  }
}
