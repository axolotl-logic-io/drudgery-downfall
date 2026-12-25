"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";

// The custom property HeldRoom's min-height reads. This hook sets it, and
// the stylesheet declares its fallback.
const ROOM_HEIGHT = "--held-room-height";

interface MeasuredSize {
  readonly width: number;
  readonly height: number;
}

function measuredSize(entry: ResizeObserverEntry): MeasuredSize {
  const box = entry.borderBoxSize.at(0);
  if (box !== undefined) {
    return { width: box.inlineSize, height: box.blockSize };
  }
  return {
    width: entry.contentRect.width,
    height: entry.contentRect.height,
  };
}

function holdHeight(room: HTMLElement, height: number): void {
  if (height > 0) {
    room.style.setProperty(ROOM_HEIGHT, `${height}px`);
  } else {
    room.style.removeProperty(ROOM_HEIGHT);
  }
}

// Keeps an element at the tallest its content has been at its current width.
// Observing an inner content wrapper reports the content's natural size before
// paint without clearing min-height or forcing layout on unrelated subtree
// mutations.
function useHeldRoom(): {
  readonly roomRef: RefObject<HTMLDivElement | null>;
  readonly contentRef: RefObject<HTMLDivElement | null>;
} {
  const roomRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect((): (() => void) | undefined => {
    const room = roomRef.current;
    const content = contentRef.current;
    if (room === null || content === null) {
      return undefined;
    }
    let heldWidth = -1;
    let most = 0;

    const observer = new ResizeObserver((entries) => {
      const entry = entries.at(-1);
      if (entry === undefined) {
        return;
      }
      const { width, height } = measuredSize(entry);
      if (width !== heldWidth) {
        heldWidth = width;
        most = height;
      } else if (height > most) {
        most = height;
      } else {
        return;
      }
      holdHeight(room, most);
    });

    observer.observe(content, { box: "border-box" });
    return (): void => {
      observer.disconnect();
      holdHeight(room, 0);
    };
  }, []);

  return { roomRef, contentRef };
}

export { useHeldRoom };
