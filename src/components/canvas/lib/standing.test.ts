import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { allStanding, newsOfStanding, standsHere } from "./standing";

describe("what stands still in an island", () => {
  it("is known from when it is in its place until it goes", () => {
    const [tree, hedge] = [new THREE.Mesh(), new THREE.Mesh()];
    const before = newsOfStanding();
    const fell = standsHere(tree);
    const cut = standsHere(hedge);
    expect(allStanding()).toEqual([tree, hedge]);
    const between = newsOfStanding();
    expect(between).not.toBe(before);
    fell();
    expect(allStanding()).toEqual([hedge]);
    expect(newsOfStanding()).not.toBe(between);
    cut();
    expect(allStanding()).toEqual([]);
  });

  it("is told of by everything that is drawn in many copies and by every single model", () => {
    const source = (name: string) => readFileSync(join(process.cwd(), "src/components/canvas/lib", name), "utf8");
    // The copies are in their places before anybody hears of them.
    expect(source("Instanced.tsx")).toMatch(/putCopies\(ref\.current[^;]+;\s+return standsHere\(ref\.current\);/);
    expect(source("Model.tsx")).toMatch(/standsHere\(mesh\)/);
  });
});
