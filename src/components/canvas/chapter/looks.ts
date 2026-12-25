/** How the last chapter looks: a bright, still morning over the wide sea, and a golden evening on the airfield for the party. */
import type { WorldLook } from "../worlds/types";
import { AIRFIELD_LOOK } from "../worlds/airfield/look";

export const SEA_LOOK: WorldLook = {
  ...AIRFIELD_LOOK,
  sky: {
    top: "#3f8fe6",
    middle: "#8cc9fa",
    horizon: "#d6eefc",
    sun: "#fff4d6",
    // The horizon as the picture shows it, so that no line is seen where the sea ends.
    fog: "#c8dfed",
  },
  // Below there is water, and no lawns: the undersides of the clouds are bluish from it.
  light: { ...AIRFIELD_LOOK.light, groundBounce: "#c4e6fb", bounceStrength: 2.3 },
  // From the airfield the far ring of islands is still to be made out, each by what sticks out of its cloud.
  fogRange: [180, 520],
  water: { shallow: "#86e0ee", deep: "#3fa9dc", foam: "#ffffff", wide: true },
  // The only clouds are those asleep on their islands, and those that have woken up.
  cloud: null,
  blobShadow: "#17557f",
};

/** How many of the flowers, crops and tufts of grass that are drawn on other days there are at the party. */
export const PARTY_PLANTS = 0.5;

/**
 * The same airfield as ever, in the last of the sun. The sky goes from gold
 * through rose to blue, so that lanterns and soft lights show against it, but
 * on the ground it is as bright as by day: nobody at the party is in the dark.
 */
export const PARTY_LOOK: WorldLook = {
  ...AIRFIELD_LOOK,
  sky: {
    top: "#6478d6",
    middle: "#f0a0ba",
    horizon: "#ffdc98",
    sun: "#fff0c8",
    // The horizon as the picture shows it (see `WorldLook`).
    fog: "#f0ce8b",
  },
  light: { sun: "#ffeed0", sunStrength: 2.5, skyBounce: "#ffecf4", groundBounce: "#ffeedc", bounceStrength: 2.05 },
  water: { shallow: "#a9c6ee", deep: "#6f84d6", foam: "#fff1dc" },
  cloud: "#ffdccf",
  // Most of the guests stand on pale stone and on the great cloud, where the sun's own shadows are violet at this hour.
  blobShadow: "#453a58",
};
