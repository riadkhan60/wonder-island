"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import type { Page } from "@/game/storybook/pages";
import { lookOf } from "../../canvas/storybook/looks";
import { Stage } from "../../canvas/storybook/Stage";
import { useQuality } from "../../canvas/lib/useQuality";
import { useLessMotion } from "../hooks/useLessMotion";
import { StoryFace } from "./StoryFace";

/** The book opens before its picture is made: both at once would be too much for a phone. */
const BOOK_FIRST_MS = 280;

/** Shows what is inside for as long as it can be shown. */
class AsLongAsItGoes extends Component<{ onEnd: () => void; children: ReactNode }, { over: boolean }> {
  state = { over: false };

  static getDerivedStateFromError() {
    return { over: true };
  }

  componentDidCatch(): void {
    this.props.onEnd();
  }

  render(): ReactNode {
    return this.state.over ? null : this.props.children;
  }
}

interface StoryPictureProps {
  page: Page;
  hellos: number;
  onHello: () => void;
}

/**
 * The pop-up picture of a page. Whoever it is about says hello when it is
 * tapped. A device that cannot draw a second picture beside the game shows a
 * portrait instead, and everything else of the page as ever.
 */
export function StoryPicture({ page, hellos, onHello }: StoryPictureProps) {
  const { shadows } = useQuality();
  const still = useLessMotion();
  const [stage, setStage] = useState<"coming" | "there" | "refused">("coming");
  const refused = () => setStage("refused");

  useEffect(() => {
    const timer = setTimeout(() => setStage("there"), BOOK_FIRST_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="story__picture" style={{ backgroundImage: `linear-gradient(${lookOf(page).sky.join(", ")})` }}>
      {stage === "there" && (
        <AsLongAsItGoes onEnd={refused}>
          <div className="story__stage">
            <Stage page={page} still={still} shadows={shadows} hellos={hellos} onLost={refused} />
          </div>
        </AsLongAsItGoes>
      )}
      {stage === "refused" && <StoryFace who={page.who} className="story__portrait" />}
      <button type="button" className="story__hello" aria-label={`Say hello to ${page.name}`} onClick={onHello} />
    </div>
  );
}
