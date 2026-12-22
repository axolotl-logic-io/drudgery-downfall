"use client";

import type { Route } from "next";
import type { JSX, ReactNode, Ref } from "react";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import type { Passage } from "@/shared/domain/passages/passage.ts";
import type { PinChanger } from "@/shared/presentation/passages/passage-summary.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function PinnedPassageCard({
  list,
  href,
  size,
  onPin,
  dropTarget,
  ref,
  children,
}: {
  readonly list: Passage;
  readonly href: Route;
  readonly size: string;
  readonly onPin: PinChanger;
  // Whether a task from another pinned passage is being dragged over it.
  readonly dropTarget?: boolean;
  readonly ref?: Ref<HTMLElement>;
  readonly children: ReactNode;
}): JSX.Element {
  let dropTargetClass = "";
  if (dropTarget === true) {
    dropTargetClass = "border-primary ring-2 ring-primary";
  }
  return (
    <PinnedCard
      id={list.id}
      name={list.name}
      place="pinned"
      onPin={onPin}
      href={href}
      heading="h3"
      leading={
        <Icon name={`list-${list.type}`} className="shrink-0 text-primary" />
      }
      details={
        <span className="whitespace-nowrap text-muted text-sm">{size}</span>
      }
      className={dropTargetClass}
      ref={ref}
    >
      <div className="px-3 pb-1">{children}</div>
    </PinnedCard>
  );
}

export { PinnedPassageCard };
