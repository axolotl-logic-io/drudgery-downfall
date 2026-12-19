"use client";

import type { Route } from "next";
import type { JSX, ReactNode, Ref } from "react";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { PinChanger } from "@/shared/presentation/passages/passage-summary.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

function PinnedPassageCard({
  list,
  href,
  size,
  onPin,
  ref,
  children,
}: {
  readonly list: Passage;
  readonly href: Route;
  readonly size: string;
  readonly onPin: PinChanger;
  readonly ref?: Ref<HTMLElement>;
  readonly children: ReactNode;
}): JSX.Element {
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
      ref={ref}
    >
      <div className="pinned-list list-section px-3 pb-1 [&>.editable-list]:py-1 [&>.notice-slot>*>.editable-list]:py-1 [&>.notice-slot>*>.notice]:mt-2 [&>.notice-slot>*>.notice]:rounded-none [&>.notice-slot>*>.notice]:border-0 [&>.notice-slot>*>.notice]:bg-transparent [&>.notice-slot>*>.notice]:p-0 [&>.notice-slot>*>.notice]:text-muted [&>.zotero-references]:py-1">
        {children}
      </div>
    </PinnedCard>
  );
}

export { PinnedPassageCard };
