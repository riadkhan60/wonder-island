import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import { ERRAND } from "@/game/logic/errand";
import { talkShot } from "@/game/logic/talkShot";
import { ALL_WORLDS } from "@/game/world/worlds";
import type { NpcSpec } from "@/game/world/types";
import { getFriendModel } from "../characters/friendParts";
import { getMiloParts, MILO_RIG } from "../characters/miloParts";
import { talkerOf } from "./talkers";

/** Phones held sideways and upright, and a laptop, with how much of each the card with the words covers. */
const SCREENS = [
  { name: "a phone held sideways", wide: 844, high: 390, card: 0.4 },
  { name: "a phone held upright", wide: 390, high: 664, card: 0.36 },
  { name: "a laptop", wide: 1280, high: 720, card: 0.35 },
] as const;

const FRIENDS: readonly NpcSpec[] = ALL_WORLDS.flatMap((world) => world.npcs);

/** Milo as he stands and talks, his head turned so far towards the child: what may stand in front of a friend. */
function milo(look: number): THREE.Group {
  const parts = getMiloParts();
  const material = new THREE.MeshBasicMaterial();
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, [x, y, z]: readonly [number, number, number], to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  add(parts.torso, [0, 0, 0]);
  const head = add(parts.head, MILO_RIG.neck);
  head.rotation.y = -look;
  add(parts.ear, MILO_RIG.earLeft, head);
  add(parts.ear, MILO_RIG.earRight, head);
  return group;
}

/** The two of them and the camera as a talk shows them, with the friend at the origin and Milo `apart` before it. */
function talk(npc: NpcSpec, screen: (typeof SCREENS)[number], apart: number) {
  const model = getFriendModel(npc.species);
  const aspect = screen.wide / screen.high;
  const shot = talkShot({ friend: talkerOf(npc.species), apart, rise: 0, aspect, fov: THREE.MathUtils.degToRad(viewAngle(aspect)), card: screen.card });

  const body = new THREE.Mesh(model.body, new THREE.MeshBasicMaterial());
  const friend = new THREE.Group().add(body);
  friend.position.y = model.lift;
  friend.rotation.y = shot.turn;
  const bunny = milo(shot.look);
  bunny.position.z = apart;
  bunny.rotation.y = Math.PI - shot.milo;

  // Milo looks from +z towards the friend, and the camera has gone round to one side of him.
  const at = orbit({ x: 0, y: shot.up, z: apart * (1 - shot.along) }, Math.PI + shot.side, shot.down, shot.far, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 100);
  camera.position.set(at.x, at.y, at.z);
  camera.lookAt(at.lookX, at.lookY, at.lookZ);
  for (const thing of [friend, bunny, camera]) thing.updateMatrixWorld(true);

  const eyes = [-1, 1].map((side) => {
    model.eyes.computeBoundingBox();
    const { min, max } = model.eyes.boundingBox!;
    const half = (max.x - min.x) / 2;
    // The middle of the front of either eye.
    const [x, y, z] = model.rig.eyes;
    return friend.localToWorld(new THREE.Vector3(x + side * half * 0.72, y, z + max.z));
  });
  return { model, friend, bunny, camera, eyes, shot };
}

/** Whether something stands between the camera and a place. */
function covered(camera: THREE.Camera, place: THREE.Vector3, things: THREE.Object3D): boolean {
  const way = place.clone().sub(camera.position);
  const ray = new THREE.Raycaster(camera.position, way.clone().normalize(), 0.1, way.length() - 0.02);
  return ray.intersectObject(things, true).length > 0;
}

describe("a talk with each of the friends", () => {
  /** As near as Milo can come, and as far off as he can still be heard. */
  const distances = (npc: NpcSpec) => [getFriendModel(npc.species).radius + PLAYER.radius + 0.02, 2, PLAYER.interactRadius];

  it("never has Milo stand before the eyes of the one who speaks", () => {
    const hidden = FRIENDS.flatMap((npc) =>
      SCREENS.flatMap((screen) =>
        distances(npc).flatMap((apart) => {
          const { camera, eyes, bunny } = talk(npc, screen, apart);
          return eyes.some((eye) => covered(camera, eye, bunny)) ? [`${npc.id}, ${apart.toFixed(2)} m, ${screen.name}`] : [];
        }),
      ),
    );
    expect(hidden).toEqual([]);
  });

  it("shows both eyes of the one who speaks, or the near one past a long beak or a horn", () => {
    // Seen from the side their own nose is before the far eye, as it is with a real stork.
    const NOSES = ["marco", "stefan", "rufus"];
    const unseen = FRIENDS.flatMap((npc) =>
      SCREENS.flatMap((screen) => {
        const { camera, eyes, friend } = talk(npc, screen, distances(npc)[0]);
        const seen = eyes.filter((eye) => !covered(camera, eye, friend)).length;
        return seen < (NOSES.includes(npc.id) ? 1 : 2) ? [`${npc.id}, ${screen.name}: ${seen}`] : [];
      }),
    );
    expect(unseen).toEqual([]);
  });

  it("shows Milo's face too, and not the back of his head, however far behind him a narrow screen has the camera go", () => {
    const narrow = [...SCREENS, { name: "a tall phone", wide: 360, high: 780, card: 0.36 }, { name: "a tablet held upright", wide: 768, high: 1024, card: 0.3 }] as const;
    // Where a touch on a friend has him stop, as well.
    const away = FRIENDS.flatMap((npc) =>
      narrow.flatMap((screen) =>
        [...distances(npc), ERRAND.near.friend].flatMap((apart) => {
          const { shot } = talk(npc, screen as (typeof SCREENS)[number], apart);
          // How far his nose is from pointing straight away from the child: past a right angle, his eye and his nose show.
          const nose = THREE.MathUtils.radToDeg(shot.side + shot.milo + shot.look);
          return nose >= 100 ? [] : [`${npc.id}, ${apart.toFixed(2)} m, ${screen.name}: ${nose.toFixed(0)}`];
        }),
      ),
    );
    expect(away).toEqual([]);
  });

  it("has Milo turn as far as that, and his head too", () => {
    const text = (file: string) => readFileSync(join(__dirname, "..", file), "utf8");
    expect(text("camera/CameraRig.tsx")).toContain("runtime.talkMilo = turns * talk.milo;");
    expect(text("camera/CameraRig.tsx")).toContain("runtime.talkLook = turns * talk.look;");
    expect(text("characters/Player.tsx")).toMatch(/face = .* - runtime\.talkMilo;/);
    expect(text("characters/Milo.tsx")).toMatch(/head\.current\.rotation\.y = .* - a\.look/);
  });

  it("shows them whole, from their feet over the card to the top of their heads", () => {
    const cut = FRIENDS.flatMap((npc) =>
      SCREENS.flatMap((screen) =>
        distances(npc).flatMap((apart) => {
          const { camera, model } = talk(npc, screen, apart);
          model.body.computeBoundingBox();
          const top = new THREE.Vector3(0, model.lift + model.body.boundingBox!.max.y, 0).project(camera).y;
          const feet = new THREE.Vector3(0, 0, 0).project(camera).y;
          return top < 0.9 && feet > -1 + 2 * screen.card ? [] : [`${npc.id}, ${apart.toFixed(2)} m, ${screen.name}: from ${feet.toFixed(2)} to ${top.toFixed(2)}`];
        }),
      ),
    );
    expect(cut).toEqual([]);
  });

  it("goes no further off for a tail or for wings than a metre: rather a feather is cut off than a face is small", () => {
    const measures = [...new Set(FRIENDS.map((npc) => npc.species))].map((species) => ({ species, ...talkerOf(species) }));
    for (const { species, back, side } of measures) {
      expect(back, species).toBeLessThanOrEqual(1);
      expect(side, species).toBeLessThanOrEqual(1);
    }
    // There are some with more than that behind them.
    expect(measures.filter(({ back }) => back === 1).length).toBeGreaterThan(0);
  });
});
