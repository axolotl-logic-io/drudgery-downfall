"use client";

import type { Route } from "next";
import type { JSX, ReactNode, Ref } from "react";
import { CardBody } from "@/components/base/card.tsx";
import { Icon } from "@/components/base/icon.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedCard } from "@/components/features/pins/pinned-card.tsx";
import type { Passage } from "@/domain/features/passages/passage.ts";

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
  let tone: "plain" | "target" = "plain";
  if (dropTarget === true) {
    tone = "target";
  }
  return (
    <PinnedCard
      id={list.id}
      name={list.name}
      place="pinned"
      onPin={onPin}
      href={href}
      heading="h3"
      leading={<Icon name={`list-${list.type}`} tone="primary" />}
      details={
        <span className="text-sm whitespace-nowrap text-muted">{size}</span>
      }
      tone={tone}
      ref={ref}
    >
      <CardBody padding="dense">{children}</CardBody>
    </PinnedCard>
  );
}

export { PinnedPassageCard };
