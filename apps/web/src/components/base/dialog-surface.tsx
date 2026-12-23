"use client";

import { Dialog } from "@base-ui/react/dialog";
import { type JSX, type ReactNode, type RefObject, useRef } from "react";
import { FRAME_CLASSES } from "@/components/base/frame-classes.ts";
import { FrameCorners } from "@/components/base/frame-corners.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { NotificationTarget } from "@/components/base/notification-target.tsx";
import { Heading } from "@/components/base/typography.tsx";

const DIALOG_APPEARANCE =
  "data-closed:motion-safe:animate-pop-out data-open:motion-safe:animate-pop-in";
const DIALOG_LAYOUT =
  "fixed left-1/2 z-(--z-dialog) flex -translate-x-1/2 flex-col gap-3 overflow-y-auto bg-surface p-5 has-[>[data-dialog-steps]]:scroll-pb-two-targets sm:p-6";
const CENTERED_DIALOG =
  "top-1/2 max-h-dialog-viewport-height w-dialog-viewport-width -translate-y-1/2 rounded-frame";
const BOTTOM_SHEET =
  "bottom-(--keyboard-inset) max-h-dialog-sheet-height w-full rounded-t-box pb-dialog-sheet-bottom sm:top-1/2 sm:bottom-auto sm:w-dialog-viewport-width sm:-translate-y-1/2 sm:rounded-box sm:pb-dialog-sheet-bottom";

function DialogSurface({
  title,
  description,
  close,
  wide,
  sheet,
  children,
  className,
  initialFocus,
  ...content
}: Omit<Dialog.Popup.Props, "className" | "initialFocus" | "render"> & {
  readonly className?: string | undefined;
  // The control that takes focus on open, or a function that finds it.
  readonly initialFocus?:
    | RefObject<HTMLElement | null>
    | ((popup: HTMLDivElement) => boolean | HTMLElement | null | undefined)
    | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly close?: ReactNode;
  readonly wide?: boolean | undefined;
  readonly sheet?: boolean | undefined;
}): JSX.Element {
  const popupRef = useRef<HTMLDivElement>(null);
  const focusOnOpen =
    typeof initialFocus === "function"
      ? (): boolean | HTMLElement | null | undefined => {
          if (popupRef.current !== null) {
            return initialFocus(popupRef.current);
          }
          return true;
        }
      : initialFocus;
  const width = wide === true ? "max-w-5xl" : "max-w-md";
  let position = CENTERED_DIALOG;
  let shade = "bg-background/85";
  if (sheet === true) {
    position = BOTTOM_SHEET;
    shade = "bg-background/60";
  }
  return (
    <>
      <Dialog.Backdrop
        className={mergeClasses(
          "fixed inset-0 z-(--z-overlay)",
          shade,
          DIALOG_APPEARANCE,
        )}
        data-dialog-shade=""
      />
      <Dialog.Popup
        {...content}
        initialFocus={focusOnOpen}
        ref={popupRef}
        className={mergeClasses(
          DIALOG_LAYOUT,
          FRAME_CLASSES,
          "frame-corners-dialog",
          position,
          width,
          DIALOG_APPEARANCE,
          className,
        )}
        data-surface="dialog"
      >
        <FrameCorners />
        <div className="flex items-center justify-between gap-3">
          <Dialog.Title render={<Heading />}>{title}</Dialog.Title>
          {close}
        </div>
        {description !== undefined && (
          <Dialog.Description className="text-muted">
            {description}
          </Dialog.Description>
        )}
        {children}
        <NotificationTarget className="sticky -bottom-3 z-(--z-sticky-control) -mt-3 h-0 empty:hidden" />
      </Dialog.Popup>
    </>
  );
}

export { DialogSurface };
