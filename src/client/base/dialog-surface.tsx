"use client";

import { Dialog } from "@base-ui/react/dialog";
import { type JSX, type ReactNode, type RefObject, useRef } from "react";
import { FRAME_CLASSES } from "@/client/base/frame-classes.ts";
import { FrameCorners } from "@/client/base/frame-corners.tsx";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import { NotificationTarget } from "@/client/base/notification-target.tsx";
import { Heading } from "@/client/base/typography.tsx";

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

const NOTICE_OVER =
  "relative z-(--z-sticky-control) -mt-3 h-0 shrink-0 empty:hidden";
// The empty notice takes no room, so its margin cancels the gap above it.
const NOTICE_BELOW = "-mt-3 shrink-0 *:static empty:hidden has-[button]:mt-0";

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
  noticeBelow,
  children,
  initialFocus,
  ...content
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
  readonly noticeBelow?: boolean | undefined;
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
          "frame-corners",
          position,
          DIALOG_WIDTHS[width],
          DIALOG_APPEARANCE,
        )}
        data-surface="dialog"
      >
        <FrameCorners />
        <div className="flex shrink-0 items-center justify-between gap-3">
          <Dialog.Title render={<Heading />}>{title}</Dialog.Title>
          {close}
        </div>
        <div className={DIALOG_BODY}>
          {description !== undefined && (
            <Dialog.Description className="text-muted">
              {description}
            </Dialog.Description>
          )}
          {children}
        </div>
        <NotificationTarget
          className={noticeBelow === true ? NOTICE_BELOW : NOTICE_OVER}
        />
      </Dialog.Popup>
    </>
  );
}

export { DialogSurface };
