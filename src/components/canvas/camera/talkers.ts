/** What the camera has to know of each friend to take it and Milo into one picture while they talk, measured from its own model. */
import type { Talker } from "@/game/logic/talkShot";
import type { Species } from "@/game/world/types";
import { getFriendModel } from "../characters/friendParts";

/** A tail or a pair of open wings that reaches further than this may be cut off by the edge of a narrow screen. */
const REACH = 1;

const talkers = new Map<Species, Talker>();

export function talkerOf(species: Species): Talker {
  let talker = talkers.get(species);
  if (!talker) {
    const { body, eyes, lift, rig } = getFriendModel(species);
    body.computeBoundingBox();
    eyes.computeBoundingBox();
    const [all, pair] = [body.boundingBox!, eyes.boundingBox!];
    talker = {
      tall: lift + all.max.y,
      face: rig.eyes[2] + pair.max.z,
      eyes: Math.max(-pair.min.x, pair.max.x),
      back: Math.min(REACH, -all.min.z),
      side: Math.min(REACH, Math.max(-all.min.x, all.max.x)),
    };
    talkers.set(species, talker);
  }
  return talker;
}
