import { describe, expect, it } from "vitest";
import { corners, facesOf, triangles } from "@/test/models";
import { buildChime } from "../../world/chimeModels";
import { BRASS } from "./palette";
import { buildSingingCog, SINGING_COG } from "./singingCog";

describe("a singing cog", () => {
  it("is what the chimes of Cogwheel City are drawn with", () => {
    expect(corners(buildChime("cogs")).length).toBe(corners(buildSingingCog()).length);
    expect(corners(buildChime("cogs")).length).not.toBe(corners(buildChime("stones")).length);
    expect(triangles(buildSingingCog())).toBeLessThan(260);
  });

  it("has teeth all round it, wide enough to be told from a stone at a glance", () => {
    const rim = corners(buildSingingCog()).filter((p) => Math.hypot(p.x, p.z) > 0.7);
    const reachAt = (angle: number) => Math.max(...rim.filter((p) => Math.abs(Math.atan2(Math.sin(Math.atan2(p.z, p.x) - angle), Math.cos(Math.atan2(p.z, p.x) - angle))) < 0.14).map((p) => Math.hypot(p.x, p.z)));
    for (let k = 0; k < SINGING_COG.teeth; k++) {
      const tooth = reachAt((k * Math.PI * 2) / SINGING_COG.teeth);
      const gap = reachAt(((k + 0.5) * Math.PI * 2) / SINGING_COG.teeth);
      expect(tooth).toBeGreaterThan(1);
      expect(gap, `gap ${k}`).toBeLessThan(0.86);
    }
  });

  it("lies flat for Milo's feet, most of its top in the colour of its note, with a hub of brass in the middle", () => {
    const top = facesOf(buildSingingCog()).filter((face) => face.looks.y > 0.99 && face.middle.y > -0.01);
    const white = top.filter((face) => face.is("#ffffff"));
    const area = (faces: typeof top) => faces.reduce((sum, { corners: [a, b, c] }) => sum + b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, 0);
    const model = buildSingingCog();
    const { position, traits } = model.attributes;
    let coloured = 0;
    let plain = 0;
    for (let i = 0; i < position.count; i++) {
      if (traits.getX(i) > 0.5) coloured = Math.max(coloured, position.getY(i));
      else plain = Math.max(plain, position.getY(i));
    }
    expect(coloured).toBeGreaterThan(0.01);
    expect(plain).toBeLessThan(0.07);
    // Of a round of one metre, more than two thirds are the note's own colour.
    expect(area(white)).toBeGreaterThan(Math.PI * 0.67);
    expect(new Set(white.map((face) => face.middle.y.toFixed(4))).size).toBe(1);
    expect(top.some((face) => face.is(BRASS.light) && Math.hypot(face.middle.x, face.middle.z) < 0.3)).toBe(true);
  });
});
