"use client";

import { Dialog } from "@base-ui/react/dialog";
import { type JSX, type ReactNode, type RefObject, useRef } from "react";
import { FRAME_CLASSES } from "@/web/base/frame-classes.ts";
import { FrameCorners } from "@/web/base/frame-corners.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { NotificationTarget } from "@/web/base/notification-target.tsx";
import { Heading } from "@/web/base/typography.tsx";

const DIALOG_APPEARANCE =
  "data-closed:motion-safe:animate-pop-out data-open:motion-safe:animate-pop-in";
const DIALOG_LAYOUT =
  "fixed left-1/2 z-(--z-dialog) flex -translate-x-1/2 flex-col gap-3 bg-surface p-5 sm:p-6";
// The body reaches into the padding, so it clips no focus outline and its scrollbar sits inside the frame.
const DIALOG_BODY =
  "-mx-4 -my-2 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-2 tall:has-data-[dialog-actions=sticky]:scroll-pb-dialog-actions sm:-mx-5 sm:px-5";
const CENTERED_DIALOG =
  "top-1/2 max-h-dialog-viewport-height w-dialog-viewport-width -translate-y-1/2 rounded-box";
const BOTTOM_SHEET =
  "bottom-(--keyboard-inset) max-h-dialog-sheet-height w-full rounded-t-box pb-dialog-sheet-bottom sm:top-1/2 sm:bottom-auto sm:w-dialog-viewport-width sm:-translate-y-1/2 sm:rounded-box sm:pb-dialog-sheet-bottom";

// A notification belongs to the dialog, but sits at the top of the screen, clear
// of the fields and buttons.
const NOTICE = "pointer-events-none absolute inset-x-2 z-(--z-dock)";
const CENTERED_NOTICE = "top-dialog-notification-top";
const SHEET_NOTICE = "top-sheet-notification-top sm:top-dialog-notification-top";

const DIALOG_WIDTHS = {
  narrow: "max-w-md",
  card: "max-w-2xl",
  wide: "max-w-5xl",
};

function DialogSurface({
  title,
  description,
  close,
  width = "narrow",
  sheet,
  children,
  initialFocus,
  ...popup
}: Omit<Dialog.Popup.Props, "className" | "initialFocus" | "render"> & {
  readonly initialFocus?:
    | RefObject<HTMLElement | null>
    | ((popup: HTMLDivElement) => boolean | HTMLElement | null | undefined)
    | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly close?: ReactNode;
  readonly width?: keyof typeof DIALOG_WIDTHS | undefined;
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
  let position = CENTERED_DIALOG;
  let notice = CENTERED_NOTICE;
  let shade = "bg-background/85";
  if (sheet === true) {
    position = BOTTOM_SHEET;
    notice = SHEET_NOTICE;
    shade = "bg-background/60";
  }
  return (
    <>
      <Dialog.Backdrop
        className={mergeClasses("fixed inset-0 z-(--z-overlay)", shade, DIALOG_APPEARANCE)}
        data-dialog-shade=""
      />
      <Dialog.Popup
        {...popup}
        initialFocus={focusOnOpen}
        ref={popupRef}
        className={mergeClasses(
          DIALOG_LAYOUT,
          FRAME_CLASSES,
          "frame-corners",
          position,
          DIALOG_WIDTHS[width],
          DIALOG_APPEARANCE,
        )}
        data-surface="dialog"
        render={({ children: parts, ...attributes }, { open }): JSX.Element => (
          <div {...attributes}>
            {parts}
            {open && <NotificationTarget className={mergeClasses(NOTICE, notice)} />}
          </div>
        )}
      >
        <FrameCorners />
        <div className="flex shrink-0 items-center justify-between gap-3">
          <Dialog.Title render={<Heading />}>{title}</Dialog.Title>
          {close}
        </div>
        <div className={DIALOG_BODY}>
          {description !== undefined && (
            <Dialog.Description className="text-muted">{description}</Dialog.Description>
          )}
          {children}
        </div>
      </Dialog.Popup>
    </>
  );
}

export { DialogSurface };
