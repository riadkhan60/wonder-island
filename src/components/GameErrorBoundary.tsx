"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { StarSticker } from "./ui/art/Stickers";
import { Button } from "./ui/kit/Button";
import { Icon } from "./ui/kit/Icon";

interface Props {
  children: ReactNode;
}

/** What keeps the island asleep: its code never came over the net, or it came and could not run here. */
type Why = "line" | "browser";

interface State {
  why: Why | null;
}

/** The bundler gives an error of its own name when a script does not arrive. */
export const whyAsleep = (error: unknown): Why => (error instanceof Error && error.name === "ChunkLoadError" ? "line" : "browser");

const WORDS: Record<Why, string> = {
  line: "The internet went away for a moment. Ask a grown-up to look at it, and then try again.",
  browser: "Something stopped the game from starting. Ask a grown-up to try again, or to open it in a newer browser.",
};

/** A calm card with a way to try again, instead of a blank page. */
export function StillAsleep({ why }: { why: Why }) {
  return (
    <div className="veil" role="alert">
      <StarSticker className="veil__star" />
      <p className="veil__title">The island is still asleep</p>
      <p className="veil__text veil__text--problem">{WORDS[why]}</p>
      <Button tone="leaf" size="lg" onClick={() => window.location.reload()}>
        <Icon name="restart" />
        Try again
      </Button>
    </div>
  );
}

/** Shows that card if the 3D world cannot start: its code did not come, there is no WebGL, or something unexpected broke. */
export class GameErrorBoundary extends Component<Props, State> {
  state: State = { why: null };

  static getDerivedStateFromError(error: unknown): State {
    return { why: whyAsleep(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Wonder Island stopped unexpectedly.", error, info.componentStack);
  }

  render(): ReactNode {
    return this.state.why ? <StillAsleep why={this.state.why} /> : this.props.children;
  }
}
