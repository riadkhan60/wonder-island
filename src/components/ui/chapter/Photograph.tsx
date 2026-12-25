"use client";

import { useEffect, useRef } from "react";
import { PAPER } from "@/game/chapter/photo";
import { useAlbum, type PictureNumber } from "@/game/state/album";

/** One of the two big photographs that Quinn has taken, on a paper of its own: each is shown for as long as it is wanted, and the album keeps it. */
export function Photograph({ n, name }: { n: PictureNumber; name: string }) {
  const picture = useAlbum(({ pictures }) => pictures[n]);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = paper.current;
    if (!picture || !canvas) return;
    canvas.width = picture.width;
    canvas.height = picture.height;
    canvas.getContext("2d")?.drawImage(picture, 0, 0);
  }, [picture]);
  return <canvas ref={paper} className="photograph" width={PAPER.wide} height={Math.round(PAPER.wide / PAPER.shape)} role="img" aria-label={name} />;
}
