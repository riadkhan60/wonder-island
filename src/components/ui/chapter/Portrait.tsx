import type { Passenger } from "@/game/chapter/cast";
import { getWorld } from "@/game/world/worlds";
import { Face, type FaceId } from "../art/Faces";
import { LittleSticker, worldTone } from "../art/Stickers";
import { cx } from "../kit/cx";

/** The face of a friend or a guest. Lola's six lambs have two between them, one for each color of their bells. */
const faceOf = ({ id }: Passenger): FaceId => id.replace(/^(lamb-\w+)-\d$/, "$1") as FaceId;

/** The round picture of somebody who is at the party: their face, or for a little one what it is, on the color of its island. The name is always written next to it. */
export function Portrait({ who, className }: { who: Passenger; className?: string }) {
  if (who.kind !== "little") return <Face who={faceOf(who)} className={className} />;
  return (
    <span className={cx("face", className)} style={{ backgroundColor: worldTone(who.world) }} aria-hidden="true">
      <LittleSticker kind={getWorld(who.world).mission.kind} />
    </span>
  );
}
