"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX, ReactNode, RefObject } from "react";
import { Button } from "@/client/base/button.tsx";
import { PinnedPassageCard } from "@/client/features/passages/pinned-passage-card.tsx";
import { itemWords } from "@/client/shared/features/passages/item-words.ts";
import { useHasCrossingInto } from "@/client/shared/use-reorder-group.ts";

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
  const t = useTranslations();
  const words = itemWords(passage.type);
  const crossing = useHasCrossingInto(passage.id);
  return (
    <PinnedPassageCard
      passage={passage}
      href={href}
      size={t(`${words}.passageSize`, { count })}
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
          aria-label={t(`${words}.addTo`, { passage: passage.name })}
          aria-haspopup="dialog"
          onClick={onAdd}
        >
          {t(`${words}.addTask`)}
        </Button>
      </div>
    </PinnedPassageCard>
  );
}

export { PassageCardTasks };
