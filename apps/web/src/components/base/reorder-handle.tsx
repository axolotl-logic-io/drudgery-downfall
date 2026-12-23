"use client";

import {
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  use,
  useCallback,
  useRef,
} from "react";
import { Button } from "@/components/base/button.tsx";
import type { Point } from "@/components/base/placement-target.ts";
import {
  type Direction,
  ReorderContext,
} from "@/components/base/reorder-context.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";

const DRAG_THRESHOLD = 4;

// The handle that moves the item id of the ReorderableList it is in, named
// for the item's text; nothing while the list takes no moves.
function ReorderHandle({
  id,
  text,
  disabled = false,
}: {
  readonly id: string;
  readonly text: string;
  readonly disabled?: boolean;
}): JSX.Element | null {
  const reorder = use(ReorderContext);
  const pointerOriginRef = useRef<Point | undefined>(undefined);
  const draggedRef = useRef(false);

  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      if (event.detail === 0 || !draggedRef.current) {
        reorder?.select?.(id);
      }
    },
    [id, reorder],
  );
  const pointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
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
    },
    [id, reorder],
  );
  const pointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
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
    },
    [id, reorder],
  );
  const pointerUp = useCallback(
    (event: PointerEvent<HTMLButtonElement>): void => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
        reorder?.drop({ x: event.clientX, y: event.clientY });
        pointerOriginRef.current = undefined;
      }
    },
    [reorder],
  );
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        let direction: Direction = "up";
        if (event.key === "ArrowDown") {
          direction = "down";
        }
        reorder?.keyboard(id, direction);
      } else if (event.key === "Escape") {
        reorder?.cancel();
        reorder?.closePlacement();
      }
    },
    [id, reorder],
  );
  if (reorder === undefined) {
    return null;
  }
  let hint: string = REORDER_COPY.dragHint;
  let isSelected: boolean | undefined;
  if (reorder.select !== undefined) {
    hint = REORDER_COPY.tileHint;
    isSelected = reorder.selected === id;
  }
  return (
    <Button
      variant="icon"
      size="sm"
      className="cursor-grab touch-none active:cursor-grabbing"
      data-reorder-handle={true}
      label={REORDER_COPY.reorder(text)}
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
