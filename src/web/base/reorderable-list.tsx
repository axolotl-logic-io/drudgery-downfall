"use client";

import { type JSX, type ReactNode, type RefObject, useRef } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderContext } from "@/web/base/reorder-context.ts";
import { type ReorderOptions, useReorder } from "@/web/base/use-reorder.ts";

function ReorderableList({
  ref,
  children,
  label,
  className,
  ...options
}: ReorderOptions & {
  readonly ref?: RefObject<HTMLUListElement | null>;
  readonly children: ReactNode;
  readonly label: string;
  readonly className: string;
}): JSX.Element {
  const ownRef = useRef<HTMLUListElement>(null);
  const listRef = ref ?? ownRef;
  const { reorder, announcement } = useReorder(listRef, options);
  return (
    <ReorderContext value={reorder}>
      <ul ref={listRef} aria-label={label} className={mergeClasses("relative", className)}>
        {children}
      </ul>
      {options.onMove !== undefined && (
        <span className="sr-only" aria-live="polite">
          {announcement}
        </span>
      )}
    </ReorderContext>
  );
}

export { ReorderableList };
