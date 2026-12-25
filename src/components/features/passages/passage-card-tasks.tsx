"use client";

import type { ComponentProps, JSX, ReactNode, RefObject } from "react";
import { Button } from "@/components/base/button.tsx";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { useHasCrossingInto } from "@/hooks/shared/use-reorder-group.ts";

// A pinned passage's tasks in its card, with an add button in place of the
// page's add box.
function PassageCardTasks({
  passage,
  href,
  onPin,
  count,
  sectionRef,
  addRef,
  onAdd,
  children,
}: Pick<
  ComponentProps<typeof PinnedPassageCard>,
  "passage" | "href" | "onPin"
> & {
  readonly count: number;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly addRef: RefObject<HTMLButtonElement | null>;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const crossing = useHasCrossingInto(passage.id);
  return (
    <PinnedPassageCard
      passage={passage}
      href={href}
      size={GRIMOIRE_OVERVIEW_COPY.passageSize(passage.type, count)}
      onPin={onPin}
      dropTarget={crossing}
      ref={sectionRef}
    >
      {children}
      <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-t border-line-row text-sm first:border-t-0">
        <Button
          ref={addRef}
          variant="link"
          icon="plus"
          size="sm"
          aria-label={GRIMOIRE_OVERVIEW_COPY.addTo(passage)}
          aria-haspopup="dialog"
          onClick={onAdd}
        >
          {PASSAGES_COPY.wordsOf(passage.type).addTask}
        </Button>
      </div>
    </PinnedPassageCard>
  );
}

export { PassageCardTasks };
