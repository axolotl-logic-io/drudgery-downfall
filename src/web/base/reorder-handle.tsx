"use client";

import { useTranslations } from "next-intl";
import { type JSX, type KeyboardEvent, type PointerEvent, use } from "react";
import { Button } from "@/web/base/button.tsx";
import { type Direction, ReorderContext } from "@/web/base/reorder-context.ts";

function ReorderHandle({
  id,
  text,
  disabled = false,
}: {
  readonly id: string;
  readonly text: string;
  readonly disabled?: boolean;
}): JSX.Element | null {
  const t = useTranslations();
  const reorder = use(ReorderContext);

  function pointerDown(event: PointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0 || !event.isPrimary) {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    reorder?.start(id);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      reorder?.move({ x: event.clientX, y: event.clientY });
    }
  }
  function pointerUp(event: PointerEvent<HTMLButtonElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
      reorder?.drop();
    }
  }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction: Direction = event.key === "ArrowDown" ? "down" : "up";
      reorder?.keyboard(id, direction);
    } else if (event.key === "Escape") {
      reorder?.cancel();
    }
  }
  if (reorder === undefined) {
    return null;
  }
  return (
    <Button
      variant="icon"
      size="sm"
      className="cursor-grab touch-none active:cursor-grabbing"
      data-reorder-handle={true}
      label={t("reorder.reorder", { text })}
      title={t("reorder.dragHint")}
      disabled={disabled}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={reorder.cancel}
      onLostPointerCapture={reorder.cancel}
      onKeyDown={keyDown}
      icon="grip"
    />
  );
}

export { ReorderHandle };
