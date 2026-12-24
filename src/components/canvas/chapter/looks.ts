/** How the last chapter looks: a bright, still morning over the wide sea. */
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
