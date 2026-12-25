/** The colours of Friendship Field that its paint and the material of its ground share. */
import { GROUND as AIRFIELD_GROUND } from "../worlds/airfield/palette";

/** The grass in two greens. Whatever is in flower has to show against both. */
export const GRASS = { light: "#8fd068", deep: "#76c05f" } as const;
/** Under the trees. */
export const SHADE = "#4a9156";
/** The sand of the beach, dry and wet, and the sea bed. */
export const SAND = { dry: AIRFIELD_GROUND.shore, wet: AIRFIELD_GROUND.wetShore, bed: AIRFIELD_GROUND.seaBed } as const;
/** From this share of the way to the coast on there is sand. */
export const BEACH = 0.926;
