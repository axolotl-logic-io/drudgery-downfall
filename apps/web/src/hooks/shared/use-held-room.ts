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

// Keeps an element at the tallest its content has been at its current width since
// fresh last changed. Observing an inner content wrapper reports the content's
// natural size before paint without clearing min-height or forcing layout on
// unrelated subtree mutations.
function useHeldRoom(fresh: string): {
  readonly roomRef: RefObject<HTMLDivElement | null>;
  readonly contentRef: RefObject<HTMLDivElement | null>;
} {
  const roomRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const freshRef = useRef(fresh);
  const widthRef = useRef(-1);
  const mostRef = useRef(0);
  const resetRef = useRef<() => void>(() => undefined);

  useLayoutEffect((): (() => void) | undefined => {
    const room = roomRef.current;
    const content = contentRef.current;
    if (room === null || content === null) {
      return undefined;
    }
    widthRef.current = -1;
    mostRef.current = 0;

    const observer = new ResizeObserver((entries) => {
      const entry = entries.at(-1);
      if (entry === undefined) {
        return;
      }
      const { width, height } = measuredSize(entry);
      if (width !== widthRef.current) {
        widthRef.current = width;
        mostRef.current = height;
      } else if (height > mostRef.current) {
        mostRef.current = height;
      } else {
        return;
      }
      holdHeight(room, mostRef.current);
    });

    resetRef.current = (): void => {
      widthRef.current = -1;
      mostRef.current = 0;
      holdHeight(room, 0);
      observer.unobserve(content);
      observer.observe(content, { box: "border-box" });
    };

    observer.observe(content, { box: "border-box" });
    return (): void => {
      observer.disconnect();
      holdHeight(room, 0);
      resetRef.current = (): void => undefined;
    };
  }, []);

  // The content the user asked for, such as a search's matches, takes the
  // room it needs.
  useLayoutEffect(() => {
    if (freshRef.current !== fresh) {
      freshRef.current = fresh;
      resetRef.current();
    }
  }, [fresh]);

  return { roomRef, contentRef };
}

export { useHeldRoom };
