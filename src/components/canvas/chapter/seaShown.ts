/**
 * The flight over the sea from picture to picture: from what the rules say it
 * works out where Buttercup is drawn, with Milo in his seat and whoever he has
 * fetched in the cups on her wings, where everybody else is, how the clouds
 * look, and what the camera shows. No React in here, so that all of it can be
 * tested as it is flown.
 */
import { littleOnesOf } from "@/game/chapter/adrift";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { Parade } from "@/game/chapter/parade";
import type { SeaState } from "@/game/chapter/rescue";
import { BOAT, HOME_ISLET } from "@/game/chapter/sea";
import { CUP, SeaCrowd, type CupPlace } from "@/game/chapter/seaCrowd";
import { carryInPlane, newWhirl, Ridden, whirl } from "../worlds/airfield/planeRide";
import { GLIDER_SEATS } from "../worlds/airfield/planes";
import { newCarry } from "../worlds/peaks/carry";
import { placePoint, type Place } from "../worlds/peaks/rides";
import { chapterView } from "./chapterView";
import type { DrawnCloud, DrawnGreat, DrawnPuff } from "./cloudMeshes";
import { newPerson, type Person } from "./crowdMeshes";
import { SeaCamera } from "./seaCamera";
import { cloudLook, greatLook, newLook } from "./snoring";

/** Whose cup is which. */
const CUP_OF: ReadonlyMap<string, number> = new Map(GUEST_WORLDS.flatMap((world) => littleOnesOf(world).map(({ id }, i) => [id, i] as const)));

export class SeaShown {
  /** Where Buttercup is drawn, and how her propeller turns. */
  readonly place: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
  readonly spin = newWhirl();
  /** Whether she is in the middle of a loop, and leaves her smoke. */
  loops = false;
  /** Milo in his seat. */
  readonly carry = newCarry();
  readonly camera = new SeaCamera();
  private readonly parade: Parade;
  private readonly crowd = new SeaCrowd();
  private readonly ridden = new Ridden();
  private readonly people: readonly Person[];
  private readonly clouds: readonly DrawnCloud[];
  private readonly great: DrawnGreat;
  /** One for everybody who might ever need one, and those that are there just now. */
  private readonly allPuffs: readonly DrawnPuff[];
  private readonly puffs: DrawnPuff[] = [];

  constructor(sea: SeaState) {
    this.parade = new Parade(sea);
    this.people = this.crowd.figures.map(({ who, world }) => newPerson(who, world));
    this.clouds = GUEST_WORLDS.map((world) => ({ world, ...this.parade.clouds[world], ...newLook() }));
    this.great = { x: HOME_ISLET.x, y: BOAT.deck, z: HOME_ISLET.z, yaw: this.parade.great, ...newLook() };
    this.allPuffs = this.crowd.figures.map(({ world }) => ({ x: 0, y: 0, z: 0, size: 0, world }));
  }

  /** On to the next picture, `dt` seconds after the last, on a screen so many times as wide as it is high. */
  go(sea: SeaState, aspect: number, dt: number, calm: boolean): void {
    const { place, parade, crowd, people, clouds, great, puffs } = this;
    parade.go(sea, dt);
    this.ridden.go(sea.plane, sea.now, dt, place);
    this.loops = sea.plane.loop > 0;
    whirl(this.spin, sea.plane.speed, true, dt);
    carryInPlane(place, sea.plane, this.carry);

    crowd.go(sea, parade.clouds, this.cup, dt);
    puffs.length = 0;
    crowd.figures.forEach((figure, i) => {
      const person = people[i];
      const { x, y, z, yaw, size, hop, lift, landed, puff, on } = figure;
      Object.assign(person, { x, y, z, yaw, size, hop, lift, landed, pitch: 0, roll: 0, hidden: on === "hidden" });
      if (on === "cup") {
        // In her own frame, so that they lean with her, and hang on in a loop.
        const [across, up, along] = GLIDER_SEATS[CUP_OF.get(figure.who)!];
        placePoint(place, [across, up - CUP.down, along], person);
        Object.assign(person, { yaw: place.yaw, pitch: place.pitch, roll: place.roll });
      }
      if (puff > 0) puffs.push(Object.assign(this.allPuffs[i], { x, y, z, size: puff }));
    });

    clouds.forEach((cloud) => Object.assign(cloudLook(sea, cloud.world, cloud), parade.clouds[cloud.world]));
    greatLook(sea, great);
    great.y = BOAT.deck + great.up;
    great.z = HOME_ISLET.z - great.away;
    great.yaw = parade.great;

    this.camera.go(sea, parade.clouds, aspect, dt, calm);
    Object.assign(chapterView, { people, clouds, great, puffs });
  }

  /** Where a cup on her wings is just now. */
  private readonly cup: CupPlace = (i, out) => {
    placePoint(this.place, GLIDER_SEATS[i] as [number, number, number], out);
    out.yaw = this.place.yaw;
    return out;
  };
}
