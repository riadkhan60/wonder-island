"use client";

import { useEffect, useState } from "react";
import { sayingTime } from "@/game/audio/director";
import { announce } from "../kit/announce";
import { followTips } from "./tips";

/** A tip stays a little longer than it takes to say it. */
const AFTERWARDS_MS = 1500;

/** A word of help while Milo is on foot, for as long as it takes to hear it or until he has something else to do. It never needs an answer. */
export function Tip() {
  const [line, setLine] = useState<string | null>(null);

  useEffect(
    () =>
      followTips((tip) => {
        setLine(tip);
        if (tip !== null) announce(tip);
      }),
    [],
  );

  useEffect(() => {
    if (line === null) return;
    const timer = window.setTimeout(() => setLine(null), sayingTime(line) + AFTERWARDS_MS);
    return () => window.clearTimeout(timer);
  }, [line]);

  return line === null ? null : <p className="tip">{line}</p>;
}
