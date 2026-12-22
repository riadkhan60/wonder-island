"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { StarSticker } from "./ui/art/Stickers";
import { Button } from "./ui/kit/Button";
import { Icon } from "./ui/kit/Icon";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * If the 3D world cannot start (no WebGL, or something unexpected broke), the
 * player gets a calm message and a way to try again instead of a blank page.
 */
export class GameErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Wonder Island stopped unexpectedly.", error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="veil" role="alert">
        <StarSticker className="veil__star" />
        <p className="veil__title">The island is still asleep</p>
        <p className="veil__text veil__text--problem">
          Something stopped the game from starting. Ask a grown-up to try again, or to open it in a newer browser.
        </p>
        <Button tone="leaf" size="lg" onClick={() => window.location.reload()}>
          <Icon name="restart" />
          Try again
        </Button>
      </div>
    );
  }
}
