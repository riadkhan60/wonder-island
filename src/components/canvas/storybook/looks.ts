/** The light and the sky of a picture: those of its island, or of the night. */
import type { Page } from "@/game/storybook/pages";
import { WORLD_VIEWS } from "../worlds";

export interface PictureLook {
  /** From the top of the picture down to the ground. */
  sky: readonly [top: string, middle: string, horizon: string];
  above: string;
  below: string;
  soft: number;
  sun: string;
  strong: number;
}

const NIGHT: PictureLook = { sky: ["#232a63", "#4a4f97", "#8f86c4"], above: "#a9b6f2", below: "#56518c", soft: 2.3, sun: "#f2ecff", strong: 1.9 };

export function lookOf({ world, night }: Pick<Page, "world" | "night">): PictureLook {
  if (night) return NIGHT;
  const { sky, light } = WORLD_VIEWS[world].look;
  return { sky: [sky.top, sky.middle, sky.horizon], above: light.skyBounce, below: light.groundBounce, soft: light.bounceStrength, sun: light.sun, strong: light.sunStrength };
}
