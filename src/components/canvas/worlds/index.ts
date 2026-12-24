/** How each world of Wonder Island is drawn. Only the scene itself should need this list. */
import type { WorldId } from "@/game/world/types";
import { AIRFIELD_VIEW } from "./airfield";
import { BEACH_VIEW } from "./beach";
import { CANYON_VIEW } from "./canyon";
import { CITY_VIEW } from "./city";
import { CASTLE_VIEW } from "./castle";
import { FOREST_VIEW } from "./forest";
import { FUNFAIR_VIEW } from "./funfair";
import { HARBOUR_VIEW } from "./harbour";
import { GARDEN_VIEW } from "./garden";
import { JUNGLE_VIEW } from "./jungle";
import { MEADOW_VIEW } from "./meadow";
import { MOON_VIEW } from "./moon";
import { PEAKS_VIEW } from "./peaks";
import { RAILWAY_VIEW } from "./railway";
import { REEF_VIEW } from "./reef";
import { SAVANNA_VIEW } from "./savanna";
import { SNOW_VIEW } from "./snow";
import { TOWN_VIEW } from "./town";
import type { WorldView } from "./types";
import { VALLEY_VIEW } from "./valley";

export const WORLD_VIEWS: Record<WorldId, WorldView> = {
  forest: FOREST_VIEW,
  snow: SNOW_VIEW,
  beach: BEACH_VIEW,
  meadow: MEADOW_VIEW,
  valley: VALLEY_VIEW,
  savanna: SAVANNA_VIEW,
  jungle: JUNGLE_VIEW,
  moon: MOON_VIEW,
  reef: REEF_VIEW,
  peaks: PEAKS_VIEW,
  canyon: CANYON_VIEW,
  town: TOWN_VIEW,
  railway: RAILWAY_VIEW,
  harbour: HARBOUR_VIEW,
  garden: GARDEN_VIEW,
  city: CITY_VIEW,
  castle: CASTLE_VIEW,
  funfair: FUNFAIR_VIEW,
  airfield: AIRFIELD_VIEW,
};
