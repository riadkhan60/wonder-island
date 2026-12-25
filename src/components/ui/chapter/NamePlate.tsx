import { passenger } from "@/game/chapter/cast";
import { nameWords } from "@/game/chapter/words";
import { WorldSticker, worldTone } from "../art/Stickers";
import { Portrait } from "./Portrait";

/** Who Milo is with, at the party and in Friendship Field: their face, their name, and the island they come from, in words and as its sticker. */
export function NamePlate({ id }: { id: string }) {
  const who = passenger(id);
  const { name, from } = nameWords(id);
  return (
    <p className="gala__plate">
      <Portrait who={who} />
      <span className="gala__who">
        <b>{name}</b>
        <span className="gala__from">from {from}</span>
      </span>
      <span className="gala__island" style={{ backgroundColor: worldTone(who.world) }}>
        <WorldSticker world={who.world} />
      </span>
    </p>
  );
}
