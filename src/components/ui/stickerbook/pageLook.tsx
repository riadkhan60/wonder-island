import type { ReactNode } from "react";
import type { BookPage } from "@/game/logic/stickerBook";
import { getWorld } from "@/game/world/worlds";
import { Face } from "../art/Faces";
import { FRIENDS_TONE, FriendsSticker, WorldSticker, worldTone } from "../art/Stickers";

export interface PageLook {
  name: string;
  /** The colour of its paper. */
  tone: string;
  picture: ReactNode;
}

/** What a page of the sticker book is called, and what it looks like. */
export function pageLook(page: BookPage): PageLook {
  if (page === "milo") return { name: "Milo's sticker book", tone: "#ffd9a8", picture: <Face who="milo" /> };
  if (page === "rescue") return { name: "The Big Rescue", tone: FRIENDS_TONE, picture: <FriendsSticker /> };
  return { name: getWorld(page).name, tone: worldTone(page), picture: <WorldSticker world={page} /> };
}
