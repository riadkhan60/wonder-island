"use client";

import { useEffect } from "react";
import { voice } from "@/game/audio/voice";
import { insideAnotherPage } from "@/game/input/hostPage";
import { StarSticker } from "../art/Stickers";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

/** What the card says, and what is read aloud with it. */
export const PICTURE_GONE = {
  title: "Where did the island go?",
  text: "Press the green button to bring it back. Your stars are safe!",
} as const;

/**
 * Over everything where the device has put the picture away and does not give
 * it back by itself (see `watchPicture`): there is nothing to see but the sky
 * then, and only opening the game again brings the island back.
 */
export function PictureGone() {
  useEffect(() => voice.speak(`${PICTURE_GONE.title} ${PICTURE_GONE.text}`), []);

  return (
    <div className="veil" role="alert">
      <StarSticker className="veil__star" />
      <p className="veil__title">{PICTURE_GONE.title}</p>
      <p className="veil__text veil__text--problem">{PICTURE_GONE.text}</p>
      <Button tone="leaf" size="lg" autoFocus={!insideAnotherPage()} onClick={() => window.location.reload()}>
        <Icon name="restart" />
        Bring it back
      </Button>
    </div>
  );
}
