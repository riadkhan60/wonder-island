/** That the sun's shadows are where they should be, and nowhere else. */
import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { SUN_SHADOW, shadowDot } from "./sunShadow";

const SHADED = Object.entries(QUALITY_PRESETS).filter(([, quality]) => quality.shadows);

describe("the shadows the sun throws", () => {
  it.each(SHADED)("leave no dots on a wall that the sun only grazes, and yet begin at the feet of whoever throws them: %s", (_level, { shadowMapSize }) => {
    // Its soft edge takes in the dots of the picture round about, which on such a wall are as far behind it as they are apart.
    expect(SUN_SHADOW.normalBias).toBeGreaterThanOrEqual((SUN_SHADOW.radius - 0.5) * shadowDot(shadowMapSize));
    // A little one's foot is no longer than this.
    expect(SUN_SHADOW.normalBias).toBeLessThanOrEqual(0.25);
  });

  it("are looked at on every setting that has them", () => {
    expect(SHADED.length).toBeGreaterThanOrEqual(2);
  });
});
