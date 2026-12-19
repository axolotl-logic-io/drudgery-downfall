"use client";

import {
  type JSX,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";

// The custom property the slot's min-height reads. The slot sets it, and
// the stylesheet declares its fallback.
const SLOT_HEIGHT = "--notice-slot-height";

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

function holdHeight(slot: HTMLElement, height: number): void {
  if (height > 0) {
    slot.style.setProperty(SLOT_HEIGHT, `${height}px`);
  } else {
    slot.style.removeProperty(SLOT_HEIGHT);
  }
}

// Keeps a slot at the tallest its content has been at its current width since
// fresh last changed. Observing an inner content wrapper reports the content's
// natural size before paint without clearing min-height or forcing layout on
// unrelated subtree mutations.
function useHeldRoom(fresh: string): {
  readonly slotRef: RefObject<HTMLDivElement | null>;
  readonly contentRef: RefObject<HTMLDivElement | null>;
} {
  const slotRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const freshRef = useRef(fresh);
  const widthRef = useRef(-1);
  const mostRef = useRef(0);
  const resetRef = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    const content = contentRef.current;
    if (slot === null || content === null) {
      return;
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
      holdHeight(slot, mostRef.current);
    });

    resetRef.current = (): void => {
      widthRef.current = -1;
      mostRef.current = 0;
      holdHeight(slot, 0);
      observer.unobserve(content);
      observer.observe(content, { box: "border-box" });
    };

    observer.observe(content, { box: "border-box" });
    return (): void => {
      observer.disconnect();
      holdHeight(slot, 0);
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

  return { slotRef, contentRef };
}

// Where feedback shows once the page has loaded: the notices a part of the
// page gives after an action (an Alert for a problem, FormStatus for a
// result), together with the content around them that they replace, such
// as the form that saved or the list item that left. The slot keeps the
// most room its content has taken since the page opened, or since fresh
// changed, so when a notice takes the place of content that leaves at the
// same moment, or goes away, nothing after the slot moves. Its content
// keeps the spacing of the column around it.
function NoticeSlot({
  fresh = "",
  children,
}: {
  // Changes when the user asks for other content, such as by searching, so
  // the slot takes only the room that content needs.
  readonly fresh?: string;
  readonly children: ReactNode;
}): JSX.Element {
  const { slotRef, contentRef } = useHeldRoom(fresh);
  return (
    <div
      data-notice-slot=""
      className="flex min-h-(--notice-slot-height) min-w-0 flex-col gap-inherit"
      ref={slotRef}
    >
      <div className="flex min-w-0 flex-col gap-inherit" ref={contentRef}>
        {children}
      </div>
    </div>
  );
}

export { NoticeSlot };
