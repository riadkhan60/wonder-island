import { passenger } from "@/game/chapter/cast";
import { Face } from "../art/Faces";
import { Portrait } from "../chapter/Portrait";

/** The round picture of anybody in the book. The name is always written next to it. */
export function StoryFace({ who, className }: { who: string; className?: string }) {
  return who === "milo" ? <Face who="milo" className={className} /> : <Portrait who={passenger(who)} className={className} />;
}
