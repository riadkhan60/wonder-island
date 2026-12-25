/**
 * The party from picture to picture: from what the rules say it works out
 * where everybody is drawn, how they dance, wave and cheer, and how their
 * clouds look. No React in here, so that all of it can be tested as it goes.
 */
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { PARTY, type PartyState } from "@/game/chapter/party";
import { PartyCrowd, armsUp, type Figure } from "@/game/chapter/partyCrowd";
import { cloudAt } from "@/game/chapter/partyMoves";
import { PHOTO_PLACES } from "@/game/chapter/photo";
import { clamp, expDamp, smoothstep } from "@/game/core/math";
import type { NpcId, Point3 } from "@/game/world/types";
import { chapterView } from "./chapterView";
import type { DrawnCloud } from "./cloudMeshes";
import { newPerson, type Person } from "./crowdMeshes";
import { FRIENDS_HERE, friendsAway } from "./partyFriends";
import { awakeLook, newLook } from "./snoring";

/** How they dance: how high they bob, and how often in a second, which is how fast the tune of the party goes. */
export const DANCE = { high: 0.11, beat: 1 / PARTY.beat } as const;
/** How far their arms are up: on the cloud, on a leap, for whoever says their name and for how long, for a hop of so many metres, and how quickly they move. */
const ARMS = { cloud: 0.55, leap: 0.8, hello: 0.9, hellos: 1.3, hop: 0.6, quick: 4.2 } as const;

export class PartyShown {
  private readonly crowd = new PartyCrowd();
  private readonly people: readonly Person[] = PHOTO_PLACES.map(({ who }) => newPerson(who.id, who.world));
  private readonly clouds: readonly DrawnCloud[] = GUEST_WORLDS.map((world) => ({ world, x: 0, y: 0, z: 0, yaw: 0, boat: 1, ...newLook() }));

  /** On to the next picture, `dt` seconds after the last. `hosts` says whether the airfield's own friends can be drawn among the others. */
  go(party: PartyState, milo: Point3, dt: number, calm: boolean, hosts: boolean): void {
    const { crowd, people, clouds } = this;
    crowd.go(party, milo, dt);
    const away = friendsAway(party.stage, hosts);
    crowd.figures.forEach((figure, i) => {
      const person = people[i];
      const { x, y, z, yaw, landed, who } = figure;
      const { flies } = PHOTO_PLACES[i];
      const dances = calm || flies || !isDancing(party, figure) ? 0 : bob(party.now, i);
      const hop = Math.max(figure.hop, dances);
      const lift = expDamp(person.lift, flies ? 0 : arms(party, figure), 14, dt);
      Object.assign(person, { x, y, z, yaw, landed, hop });
      person.lift = clamp(lift, person.lift - ARMS.quick * dt, person.lift + ARMS.quick * dt);
      // The airfield's own friends are drawn by the scene as long as they are where they stand.
      person.hidden = FRIENDS_HERE.includes(who as NpcId) && !away.includes(who as NpcId);
    });
    clouds.forEach((cloud, i) => awakeLook(party.now, i, Object.assign(cloud, cloudAt(party, cloud.world, cloud))));
    Object.assign(chapterView, { people, clouds, great: null, puffs: NONE });
  }
}
const NONE: readonly never[] = [];

/** Whoever has their feet on the ground at the party dances; for the picture everybody holds still. */
const isDancing = ({ stage }: PartyState, { on }: Figure): boolean => on === "ground" && (stage === "arrival" || stage === "party" || stage === "back");

/** How far somebody is off the ground as they dance: every other one is up while the others are down. */
const bob = (now: number, i: number): number => DANCE.high * Math.abs(Math.sin((now * DANCE.beat + (i % 2) / 2) * Math.PI));

/** How far somebody's arms are to be up. */
function arms(party: PartyState, { who, on, hop }: Figure): number {
  if (on === "cloud") return ARMS.cloud * smoothstep(0.35, 0.6, Math.sin(party.now * 1.7 + who.length * 1.9) * 0.5 + 0.5);
  if (on === "leap") return ARMS.leap;
  if (party.near === who && party.now - party.named < ARMS.hellos) return ARMS.hello;
  return Math.max(armsUp(party), clamp(hop / ARMS.hop, 0, 1));
}
