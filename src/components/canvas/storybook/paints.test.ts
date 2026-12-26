import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { getBlobShadowMaterial, solidMaterial } from "../lib/materials";
import { ownPaints } from "./paints";

// The dark spot's picture is painted in the browser; here it is only something to have.
vi.mock("../lib/materials", async (importOriginal) => {
  const real = await importOriginal<typeof import("../lib/materials")>();
  const spot = new THREE.MeshBasicMaterial({ map: new THREE.Texture(), opacity: 0.4, transparent: true });
  return { ...real, getBlobShadowMaterial: () => spot };
});

describe("the paints of a picture", () => {
  it("look like the game's own, and are others: those would keep hold of every book that was ever open", () => {
    const [here, there] = [ownPaints(false), ownPaints(false)];
    const shared = getBlobShadowMaterial();
    expect(here.solid).not.toBe(solidMaterial);
    expect((here.solid as THREE.MeshLambertMaterial).vertexColors).toBe(true);
    expect(here.spot).not.toBe(shared);
    expect(here.spot!.opacity).toBe(0.4);
    expect(here.spot!.map).not.toBeNull();
    expect(here.spot!.map).not.toBe(shared.map);
    // It is the same picture all the same, and not painted a second time.
    expect(here.spot!.map!.source).toBe(shared.map!.source);
    for (const paint of ["solid", "land", "spot"] as const) expect(here[paint]).not.toBe(there[paint]);
  });

  it("have no dark spot where there are real shadows", () => {
    expect(ownPaints(true).spot).toBeNull();
  });

  it("are all given back with the book, and none of the game's", () => {
    const paints = ownPaints(false);
    const given: string[] = [];
    const shared = getBlobShadowMaterial();
    for (const [name, one] of Object.entries({ solid: paints.solid, land: paints.land, spot: paints.spot!, picture: paints.spot!.map!, "the game's": solidMaterial, "the game's spot": shared, "the game's picture": shared.map! })) one.addEventListener("dispose", () => given.push(name));
    paints.dispose();
    expect(given.sort()).toEqual(["land", "picture", "solid", "spot"]);
  });
});
