/** That a cloud is lit by its sky: white on top, and in the soft colour of the sky below, whatever grows under it. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { worksOut } from "@/test/glsl";
import { lightness } from "@/test/colours";
import { nearLens } from "../lib/materials";
import { WORLD_VIEWS } from "../worlds";
import { CLOUD_LIT, newClouds, underOf } from "./cloudLook";

const lit = worksOut(CLOUD_LIT, "up");
const CLOUDY = Object.entries(WORLD_VIEWS).flatMap(([id, { look }]) => (look.cloud === null ? [] : [{ id, cloud: look.cloud, sky: look.sky }]));

describe("the look of the clouds", () => {
  it("goes softly from the colour of its underside to that of its top", () => {
    expect(lit(-1)).toBe(0);
    expect(lit(1)).toBe(1);
    for (let up = -1; up < 1; up += 0.05) expect(lit(up + 0.05)).toBeGreaterThanOrEqual(lit(up));
    // Nowhere so quickly that a line would show: over a quarter of a turn or more.
    for (let up = -1; up < 0.9; up += 0.1) expect(lit(up + 0.1) - lit(up)).toBeLessThan(0.17);
    // A side that is upright is lit for the most part.
    expect(lit(0)).toBeGreaterThan(0.4);
  });

  it("has an underside between the cloud's own colour and the sky's on every island, plainly darker than the top and never dark", () => {
    expect(CLOUDY.length).toBe(17);
    for (const { id, cloud, sky } of CLOUDY) {
      const [top, under, air] = [new THREE.Color(cloud), underOf(cloud, sky.middle), new THREE.Color(sky.middle)];
      for (const part of ["r", "g", "b"] as const) {
        expect(under[part], `${id} ${part}`).toBeGreaterThanOrEqual(Math.min(top[part], air[part]) - 1e-6);
        expect(under[part], `${id} ${part}`).toBeLessThanOrEqual(Math.max(top[part], air[part]) + 1e-6);
      }
      const darker = lightness(top) - lightness(under);
      expect(darker, id).toBeGreaterThan(0.04);
      expect(darker, id).toBeLessThan(0.16);
    }
  });

  it("melts away before the camera as trees do, and takes nothing from the light on the ground", () => {
    const lambert = THREE.ShaderLib.lambert;
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader };
    const material = newClouds("#ffffff", "#a9dcff");
    material.onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain(nearLens("depth"));
    // Its own colour where it is lit, and that of the underside where it is not.
    expect(shader.fragmentShader).toContain(`outgoingLight = mix( uUnder, diffuseColor.rgb, ${CLOUD_LIT} );`);
    // Worked out after three's own light, in place of it.
    expect(shader.fragmentShader.indexOf(CLOUD_LIT)).toBeGreaterThan(shader.fragmentShader.indexOf("vec3 outgoingLight"));
    expect(shader.fragmentShader.indexOf(CLOUD_LIT)).toBeLessThan(shader.fragmentShader.indexOf("#include <opaque_fragment>"));
    expect(shader.uniforms.uUnder.value.equals(underOf("#ffffff", "#a9dcff"))).toBe(true);
    // One program for every island's clouds.
    expect(newClouds("#ffd8cf", "#c49be2").customProgramCacheKey()).toBe(material.customProgramCacheKey());
    expect(material.toneMapped).toBe(false);
  });
});
