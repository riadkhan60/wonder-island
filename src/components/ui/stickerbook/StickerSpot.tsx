import { BADGES, type BadgeId } from "@/game/logic/progression";
import type { StickerClue } from "@/game/logic/stickerBook";
import { BadgeSticker } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Ring } from "./Ring";

interface StickerSpotProps {
  id: BadgeId;
  earned: boolean;
  clue: StickerClue;
  /** It is the newest, and nobody has touched it yet. */
  fresh: boolean;
  /** How many times it has been touched while the page was open: it hops each time. */
  touches: number;
  onTouch: (id: BadgeId) => void;
}

/** A place on a page: the sticker stuck on it, or its shape with a ring that shows how far it has come. */
export function StickerSpot({ id, earned, clue: { current, total }, fresh, touches, onTouch }: StickerSpotProps) {
  return (
    <li>
      <Button bare className="stickerbook__spot" data-earned={earned || undefined} data-fresh={fresh || undefined} onClick={() => onTouch(id)}>
        <span key={touches} className="stickerbook__sticker" data-touched={touches > 0 || undefined}>
          <BadgeSticker id={id} earned={earned} />
          {!earned && <Ring current={current} total={total} />}
        </span>
        <span className="stickerbook__called">{BADGES[id].title}</span>
        <span className="sr-only">{earned ? (fresh ? ", new" : ", yours") : current > 0 ? `, ${current} of ${total} so far` : ", still to come"}</span>
      </Button>
    </li>
  );
}
