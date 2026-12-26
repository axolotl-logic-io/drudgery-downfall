"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  use,
  useRef,
} from "react";
import { Button } from "@/client/base/button.tsx";
import type { Point } from "@/client/base/placement-target.ts";
import {
  type Direction,
  ReorderContext,
} from "@/client/base/reorder-context.ts";

const DRAG_THRESHOLD = 4;

function isOver(element: Element, { x, y }: Point): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return x >= left && x <= right && y >= top && y <= bottom;
}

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
  const pointerOriginRef = useRef<Point | undefined>(undefined);
  const draggedRef = useRef(false);

  function select(event: MouseEvent<HTMLButtonElement>): void {
    if (event.detail === 0 || !draggedRef.current) {
      reorder?.select?.(id);
    }
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0 || !event.isPrimary) {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggedRef.current = false;
    if (reorder?.select === undefined) {
      reorder?.start(id);
    } else {
      pointerOriginRef.current = { x: event.clientX, y: event.clientY };
    }
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>): void {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }
    const origin = pointerOriginRef.current;
    if (origin !== undefined && !draggedRef.current) {
      if (
        Math.hypot(event.clientX - origin.x, event.clientY - origin.y) <
        DRAG_THRESHOLD
      ) {
        return;
      }
      draggedRef.current = true;
      reorder?.start(id);
    }
    reorder?.move({ x: event.clientX, y: event.clientY });
  }
  function pointerUp(event: PointerEvent<HTMLButtonElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      const point = { x: event.clientX, y: event.clientY };
      event.currentTarget.releasePointerCapture(event.pointerId);
      if (reorder?.select !== undefined && isOver(event.currentTarget, point)) {
        draggedRef.current = false;
        reorder.cancel();
      } else {
        reorder?.drop(point);
      }
      pointerOriginRef.current = undefined;
    }
  }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction: Direction = event.key === "ArrowDown" ? "down" : "up";
      reorder?.keyboard(id, direction);
    } else if (event.key === "Escape") {
      reorder?.cancel();
      reorder?.closePlacement();
    }
  }
  if (reorder === undefined) {
    return null;
  }
  let hint: string = t("reorder.dragHint");
  let isSelected: boolean | undefined;
  if (reorder.select !== undefined) {
    hint = t("reorder.tileHint");
    isSelected = reorder.selected === id;
  }
  return (
    <Button
      variant="icon"
      size="sm"
      className="cursor-grab touch-none active:cursor-grabbing"
      data-reorder-handle={true}
      label={t("reorder.reorder", { text })}
      title={hint}
      pressed={isSelected}
      onClick={select}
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
