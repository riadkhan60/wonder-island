/**
 * One picture of the storybook: a hill of its island with everything in its
 * place, which stands up out of the page as the page is opened. It is made a
 * piece a frame, so that no phone holds its breath, and once everybody stands
 * nothing moves by itself any more.
 */
import * as THREE from "three";
import type { Page } from "@/game/storybook/pages";
import { cutOutOf, thingOf } from "@/game/storybook/things";
import type { WorldId } from "@/game/world/types";
import { limbAt, type Limb } from "../chapter/everybody";
import { cylinder, merge, part } from "../lib/geometry";
import { solidMaterial } from "../lib/materials";
import { buildCutOut } from "./cutOuts";
import { buildCompanion, buildFigure, type Figure } from "./figures";
import { ANIMAL, HILL, HOP, RISE, groundAt, hopped, risen, spotFor, type Measure, type Slot } from "./scene";
import { buildThing } from "./things";

type Geo = THREE.BufferGeometry;

/** What the ground of each island is painted in. */
export const LAND: Readonly<Record<WorldId, string>> = {
  forest: "#9fe082",
  snow: "#eaf2fd",
  beach: "#fbe7b6",
  meadow: "#b7d873",
  valley: "#8fd96a",
  savanna: "#e3c45e",
  jungle: "#63b24a",
  moon: "#cfd2ea",
  reef: "#f7ebcf",
  peaks: "#8ccf63",
  canyon: "#e9a468",
  town: "#86c95a",
  railway: "#8fc95c",
  harbour: "#8fc76a",
  garden: "#7cc25c",
  city: "#93d07b",
  castle: "#a8d06c",
  funfair: "#7fc489",
  airfield: "#8fcf62",
};

export interface PopUpOptions {
  /** Everything is simply there: for whoever wants no movement. */
  still: boolean;
  /** The soft dark spot that lies under everything where there are no shadows; null where there are. */
  blob: THREE.Material | null;
}

/** Something that stands up. */
interface Piece {
  /** What turns up out of the page; the group it is in stands where it belongs. */
  turns: THREE.Group;
  /** Hangs on a thread, and comes down from above instead. */
  hangs: boolean;
  /** When it begins to stand up. */
  begins: number;
}

/** From how far up something comes down on its thread, and how high the thread goes. */
const THREAD = { from: 3, top: 9, wide: 0.012, color: "#fffdf6" } as const;
/** How far a spot of shadow lies over the ground, so that it does not flicker. */
const BLOB_LIFT = 0.03;

const box = new THREE.Box3();

function measure(shape: Geo, up: number): Measure {
  box.setFromBufferAttribute(shape.attributes.position as THREE.BufferAttribute);
  return { wide: box.max.x - box.min.x, high: box.max.y, deep: box.max.z - box.min.z, up };
}

/** What a page has in one of its places: all in one piece, where it stands or hangs. */
function build(world: WorldId, prop: string): { shape: Geo; up: number; floats: number } {
  if (prop.startsWith("@")) {
    const { shape, up } = buildCompanion(prop.slice(1));
    return { shape, up: 0, floats: up };
  }
  const paper = cutOutOf(prop);
  const thing = paper ?? thingOf(world, prop);
  if (!thing) throw new Error(`Nobody knows how to make ${prop}`);
  const shape = paper ? buildCutOut(paper) : buildThing(thingOf(world, prop)!);
  if (thing.up === 0) return { shape, up: 0, floats: 0 };
  const from = thing.up + thing.high * 0.94;
  const thread = part(cylinder(THREAD.wide, THREAD.wide, THREAD.top - from, 5), THREAD.color, { p: [0, (THREAD.top + from) / 2, 0] });
  return { shape: merge([shape, thread]), up: thing.up, floats: 0 };
}

export class PopUp {
  readonly object = new THREE.Group();
  /** What still has to be made, one after another. */
  private readonly toMake: (() => void)[] = [];
  private readonly pieces: Piece[] = [];
  private readonly land: THREE.MeshLambertMaterial;
  private figure: Figure | null = null;
  private readonly hops = new THREE.Group();
  private readonly limbs: { limb: Limb; mesh: THREE.Mesh }[] = [];
  private clock = 0;
  /** When the hop it is in the middle of began. */
  private hopFrom = -Infinity;
  private gone = false;

  constructor(
    private readonly page: Page,
    private readonly options: PopUpOptions,
  ) {
    const hill = new THREE.SphereGeometry(HILL.radius, 64, 24, 0, Math.PI * 2, 0, 0.75).scale(HILL.wide, 1, 1).translate(0, -HILL.radius, 0);
    this.land = new THREE.MeshLambertMaterial({ color: LAND[page.world] });
    const ground = new THREE.Mesh(hill, this.land);
    ground.receiveShadow = options.blob === null;
    this.object.add(ground);

    const alone = page.scene[0] === null || page.scene[1] === null;
    this.toMake.push(() => {
      this.figure = buildFigure(page.who);
    });
    page.scene.forEach((prop, slot) => {
      if (prop !== null) this.toMake.push(() => this.put(prop, slot as Slot, alone));
    });
    this.toMake.push(() => this.enter());
  }

  /** Every other picture is the other way round, so that two pages after each other never look alike. */
  private get flip(): boolean {
    return this.page.number % 2 === 0;
  }

  private mesh(shape: Geo): THREE.Mesh {
    const mesh = new THREE.Mesh(shape, solidMaterial);
    mesh.castShadow = mesh.receiveShadow = this.options.blob === null;
    return mesh;
  }

  /** Stands something up at a place; what turns up out of the page is given back, to be filled. */
  private stand(name: string, { x, y, z, yaw }: { x: number; y: number; z: number; yaw: number }, foot: number, hangs: boolean): THREE.Group {
    const place = new THREE.Group();
    place.name = name;
    place.position.set(x, y, z);
    place.rotation.y = yaw;
    const turns = new THREE.Group();
    place.add(turns);
    const { blob } = this.options;
    if (blob && !hangs) {
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(foot, foot).rotateX(-Math.PI / 2), blob);
      spot.position.y = BLOB_LIFT + groundAt(x, z) - y;
      place.add(spot);
    }
    const last = this.pieces[this.pieces.length - 1];
    this.pieces.push({ turns, hangs, begins: last ? Math.max(this.clock, last.begins + RISE.apart) : this.clock });
    this.object.add(place);
    return turns;
  }

  private put(prop: string, slot: Slot, alone: boolean): void {
    const { shape, up, floats } = build(this.page.world, prop);
    const size = measure(shape, up);
    const spot = spotFor(slot, size, this.animal(), { alone, flip: this.flip });
    this.stand(prop, { ...spot, y: spot.y + floats }, Math.min(size.wide, 3) * 1.15, up > 0).add(this.mesh(shape));
  }

  private animal(): Measure {
    const { size, up } = this.figure!;
    return { wide: size.x, high: size.y, deep: size.z, up };
  }

  /** Whoever the page is about comes last, with a hop. */
  private enter(): void {
    const { body, limbs, size, up } = this.figure!;
    // Somebody long is seen from the side.
    const yaw = (size.z > size.x * 1.2 ? 0.75 : ANIMAL.yaw) * (this.flip ? -1 : 1);
    const turns = this.stand(this.page.who, { x: 0, y: groundAt(0, ANIMAL.z) + up, z: ANIMAL.z, yaw }, Math.min(size.x, 2.4) * 1.1, false);
    turns.add(this.hops.add(this.mesh(body)));
    for (const limb of limbs) {
      const mesh = this.mesh(limb.shape);
      mesh.matrixAutoUpdate = false;
      this.hops.add(mesh);
      this.limbs.push({ limb, mesh });
    }
    if (!this.options.still) this.hopFrom = this.pieces[this.pieces.length - 1].begins + RISE.lasts * 0.4;
  }

  /** Goes on by `dt` seconds; true while there is something still to come, or something that moves. */
  advance(dt: number): boolean {
    if (this.gone) return false;
    this.clock += dt;
    this.toMake.shift()?.();
    const { still } = this.options;
    let moves = false;
    for (const { turns, hangs, begins } of this.pieces) {
      const { turn, size } = risen(still ? RISE.lasts : this.clock - begins);
      moves ||= turn !== 0;
      turns.rotation.x = hangs ? 0 : turn;
      turns.position.y = hangs ? (-turn / RISE.flat) * THREAD.from : 0;
      turns.scale.setScalar(hangs ? 1 : size);
      turns.visible = still || this.clock >= begins;
    }
    const since = this.clock - this.hopFrom;
    const { y, tall, lift } = hopped(since);
    this.hops.position.y = y;
    // As much shorter as somebody gets, so much wider do they get.
    this.hops.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
    for (const { limb, mesh } of this.limbs) limbAt(limb, { lift, beat: limb.kind === "wing" && lift > 0 ? since * 5 : 0 }, mesh.matrix);
    return this.toMake.length > 0 || moves || since < HOP.lasts;
  }

  /** Hops once, and says hello with both arms. */
  hop(): void {
    const here = this.toMake.length === 0 && this.clock - this.hopFrom >= HOP.lasts;
    if (here && !this.options.still && !this.gone) this.hopFrom = this.clock;
  }

  dispose(): void {
    this.gone = true;
    this.toMake.length = 0;
    this.object.traverse((one) => {
      if (one instanceof THREE.Mesh) (one.geometry as Geo).dispose();
    });
    // Made, but not in the picture yet.
    this.figure?.body.dispose();
    this.figure?.limbs.forEach((limb) => limb.shape.dispose());
    this.object.clear();
    this.land.dispose();
  }
}
