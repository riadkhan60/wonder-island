"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";
import { cx } from "./cx";
import { createOutsidePress } from "./outsidePress";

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
   * closed it, or "" when it was dismissed without choosing.
   */
  onClose: (choice: string) => void;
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

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    // The browser focuses whichever control carries `autofocus` when the card opens.
    // React keeps that attribute to itself, so the chosen control is marked here.
    dialog.querySelector("[data-autofocus]")?.setAttribute("autofocus", "");
    dialog.showModal();
  }, []);

  // Tapping outside closes the card. Browsers that do not know `closedby` yet get the same by hand.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dismiss !== "any" || "closedBy" in HTMLDialogElement.prototype) return;
    const press = createOutsidePress();
    // The pointer position is tested, not the target: the dialog is also the target of its own padding.
    const outside = (event: PointerEvent) => {
      const box = dialog.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    const onDown = (event: PointerEvent) => press.down(event.pointerId, outside(event));
    const onUp = (event: PointerEvent) => {
      if (press.up(event.pointerId, outside(event)) && (canDismiss?.() ?? true)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [dismiss, canDismiss]);

  return (
    <dialog
      ref={ref}
      className={cx("sheet", wide && "sheet--wide", className)}
      aria-labelledby={titleId}
      closedby={dismiss}
      onCancel={(event) => {
        if (canDismiss && !canDismiss()) event.preventDefault();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        const choice = dialog.returnValue;
        // Esc leaves no value, and browsers differ on clearing the old one.
        dialog.returnValue = "";
        onClose(choice);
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
