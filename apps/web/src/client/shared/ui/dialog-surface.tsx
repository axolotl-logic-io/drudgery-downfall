"use client";

import type { Dialog } from "radix-ui";
import type { ComponentProps, JSX, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { NotificationTarget } from "@/client/shared/notification-target.tsx";
import { FRAME_CLASSES } from "@/shared/presentation/ui/frame-classes.ts";
import { FrameCorners } from "@/shared/presentation/ui/frame-corners.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

const DIALOG_APPEARANCE =
  "data-[state=closed]:motion-safe:animate-pop-out data-[state=open]:motion-safe:animate-pop-in";
const DIALOG_LAYOUT =
  "fixed left-1/2 z-50 flex -translate-x-1/2 flex-col gap-3 overflow-y-auto bg-surface p-5 has-[>[data-dialog-steps]]:scroll-pb-two-targets sm:p-6";
const CENTERED_DIALOG =
  "top-1/2 max-h-dialog-viewport-height w-dialog-viewport-width -translate-y-1/2 rounded-(--frame-radius)";
const BOTTOM_SHEET =
  "bottom-(--keyboard-inset) max-h-dialog-sheet-height w-full rounded-t-box pb-dialog-sheet-bottom sm:top-1/2 sm:bottom-auto sm:w-dialog-viewport-width sm:-translate-y-1/2 sm:rounded-box sm:pb-dialog-sheet-bottom";

function DialogSurface({
  parts: { Content, Overlay, Title, Description },
  title,
  description,
  close,
  wide,
  sheet,
  children,
  className,
  ...content
}: Omit<ComponentProps<typeof Dialog.Content>, "asChild"> & {
  readonly parts: Pick<
    typeof Dialog,
    "Content" | "Overlay" | "Title" | "Description"
  >;
  readonly title: string;
  readonly description?: string | undefined;
  readonly close?: ReactNode;
  readonly wide?: boolean | undefined;
  readonly sheet?: boolean | undefined;
}): JSX.Element {
  let width = "max-w-md";
  if (wide === true) {
    width = "max-w-5xl";
  }
  let position = CENTERED_DIALOG;
  let shade = "bg-background/85";
  if (sheet === true) {
    position = BOTTOM_SHEET;
    shade = "bg-background/60";
  }
  const layout = `${DIALOG_LAYOUT} ${FRAME_CLASSES} frame-corners-dialog ${position} ${width} ${DIALOG_APPEARANCE}`;
  return (
    <>
      <Overlay
        className={`fixed inset-0 z-40 ${shade} ${DIALOG_APPEARANCE}`}
        data-dialog-shade=""
      />
      <Content
        {...content}
        className={twMerge(layout, className)}
        data-surface="dialog"
      >
        <FrameCorners />
        <div className="flex items-center justify-between gap-3">
          <Title asChild={true}>
            <Heading>{title}</Heading>
          </Title>
          {close}
        </div>
        {description !== undefined && (
          <Description className="text-muted">{description}</Description>
        )}
        {children}
        <NotificationTarget className="sticky -bottom-3 z-10 -mt-3 h-0 empty:hidden" />
      </Content>
    </>
  );
}

export { DialogSurface };
