"use client";

import type { JSX, ReactNode, RefObject } from "react";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Heading } from "@/components/base/typography.tsx";
import type { PassageCard } from "@/components/features/passages/passage-view.ts";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { useHasCrossingInto } from "@/hooks/shared/use-reorder-group.ts";

// The Overview card and Grimoires card show the same tasks with different
// headings and add controls.
function PassageCardTasks({
  card,
  count,
  sectionRef,
  addRef,
  onAdd,
  children,
}: {
  readonly card: PassageCard;
  readonly count: number;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly addRef: RefObject<HTMLButtonElement | null>;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const { passage } = card;
  const crossing = useHasCrossingInto(passage.id);
  const size = GRIMOIRE_OVERVIEW_COPY.passageSize(passage.type, count);
  let addLabel = GRIMOIRES_PAGE_COPY.addTo(passage.name);
  let accessibleLabel: string | undefined;
  if (card.view === "pinned") {
    addLabel = PASSAGES_COPY.wordsOf(passage.type).addTask;
    accessibleLabel = GRIMOIRE_OVERVIEW_COPY.addTo(passage);
  }
  const add = (
    <Button
      ref={addRef}
      variant="link"
      icon="plus"
      size="sm"
      aria-label={accessibleLabel}
      aria-haspopup="dialog"
      onClick={onAdd}
    >
      {addLabel}
    </Button>
  );
  if (card.view === "pinned") {
    return (
      <PinnedPassageCard
        passage={passage}
        href={card.href}
        size={size}
        onPin={card.onPin}
        dropTarget={crossing}
        ref={sectionRef}
      >
        {children}
        <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-t border-line-row text-sm first:border-t-0">
          {add}
        </div>
      </PinnedPassageCard>
    );
  }
  return (
    <>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label={card.label}
        className={mergeClasses("min-w-0 px-3 pt-1 pb-2", card.className)}
      >
        {card.heading === true && (
          <Heading
            as="h4"
            className="grimoire-card-passage-heading"
            size="group"
          >
            {passage.name}
            {passage.type === "task" && (
              <>
                {GRIMOIRES_PAGE_COPY.separator}
                {size}
              </>
            )}
          </Heading>
        )}
        <ul className="min-w-0" aria-label={passage.name}>
          {children}
        </ul>
      </section>
      {card.footer !== undefined && (
        <div className="order-last col-span-full flex flex-wrap items-center justify-between gap-x-2 border-t border-line-row px-3 text-xs text-muted">
          {add}
          {card.footer}
        </div>
      )}
    </>
  );
}

export { PassageCardTasks };
