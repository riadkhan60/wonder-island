"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";
import { answered } from "./answerKey";
import { cx } from "./cx";
import { dimBehind, leaveSoftly } from "./leaving";
import { createOutsidePress, isOutside, swallowClick } from "./outsidePress";

interface ModalProps {
  /** Id of the heading inside, which names the card for screen readers. */
  titleId: string;
  /**
   * How the card can be put away without choosing a button: "any" also closes
   * when the player taps outside it, "closerequest" only with Esc or Back.
   */
  dismiss?: "any" | "closerequest";
  /** Return false to keep the card open for now (for example, just after it appeared). */
  canDismiss?: () => boolean;
  /**
   * Called once the card has closed. `choice` is the value of the button that
   * closed it, or "" when it was dismissed without choosing; `leaving` is the
   * copy of the card that is just fading away, if it has one.
   */
  onClose: (choice: string, leaving?: HTMLElement | null) => void;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * A card that interrupts the game: the browser's own modal dialog, which keeps
 * focus inside, closes with Esc or the Back gesture and makes everything
 * behind it inert.
 */
export function Modal({ titleId, dismiss = "any", canDismiss, onClose, wide, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [press] = useState(createOutsidePress);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    // The browser focuses whichever control carries `autofocus` when the card opens.
    // React keeps that attribute to itself, so the chosen control is marked here.
    dialog.querySelector("[data-autofocus]")?.setAttribute("autofocus", "");
    dialog.showModal();
  }, []);

  useEffect(() => dimBehind(), []);

  // Tapping outside closes the card. The browser's own way (`closedby="any"`) also counts the end of a press that
  // opened the card, or began before it was there, and Safari does not know it: so it is done by hand everywhere.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onDown = (event: PointerEvent) => press.down(event.pointerId, isOutside(dialog, event));
    const onUp = (event: PointerEvent) => {
      if (!press.up(event.pointerId, isOutside(dialog, event)) || dismiss !== "any" || !(canDismiss?.() ?? true)) return;
      swallowClick();
      dialog.close();
    };
    const onClick = (event: MouseEvent) => {
      if (press.means(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    dialog.addEventListener("click", onClick, true);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
      dialog.removeEventListener("click", onClick, true);
    };
  }, [press, dismiss, canDismiss]);

  return (
    <dialog
      ref={ref}
      className={cx("sheet", wide && "sheet--wide", className)}
      aria-labelledby={titleId}
      closedby="closerequest"
      onKeyDown={(event) => answered(event.nativeEvent, event.currentTarget, document.activeElement)?.click()}
      onCancel={(event) => {
        if (canDismiss && !canDismiss()) event.preventDefault();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        const choice = dialog.returnValue;
        // Esc leaves no value, and browsers differ on clearing the old one.
        dialog.returnValue = "";
        onClose(choice, leaveSoftly(dialog));
      }}
    >
      {children}
    </dialog>
  );
}

interface ModalCardProps {
  titleId: string;
  title: string;
  /** Symbol in the round medallion on top of the card. */
  icon?: IconName;
  /** A picture for the medallion instead of a symbol. */
  medallion?: ReactNode;
  /** Colour of the medallion. */
  tone?: "sun" | "leaf" | "sky" | "coral" | "teal" | "lilac";
  children: ReactNode;
}

/** The white card inside a Modal, with its medallion and heading. */
export function ModalCard({ titleId, title, icon, medallion, tone = "sun", children }: ModalCardProps) {
  return (
    <div className="sheet__card">
      <div className={cx("sheet__medallion", `sheet__medallion--${tone}`)}>{medallion ?? (icon && <Icon name={icon} />)}</div>
      <h1 id={titleId} className="sheet__title">
        {title}
      </h1>
      {children}
    </div>
  );
}
