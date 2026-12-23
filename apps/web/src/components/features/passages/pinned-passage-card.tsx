"use client";

import type { Route } from "next";
import type { JSX, ReactNode, Ref } from "react";
import { CardBody } from "@/components/base/card.tsx";
import { Icon } from "@/components/base/icon.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedCard } from "@/components/features/pins/pinned-card.tsx";
import type { Passage } from "@/domain/features/passages/passage.ts";

function PinnedPassageCard({
  passage,
  href,
  size,
  onPin,
  dropTarget,
  ref,
  children,
}: {
  readonly passage: Passage;
  readonly href: Route;
  readonly size: string;
  readonly onPin: PinChanger;
  // Whether a task from another pinned passage is being dragged over it.
  readonly dropTarget?: boolean;
  readonly ref?: Ref<HTMLElement>;
  readonly children: ReactNode;
}): JSX.Element {
  const tone: "plain" | "target" = dropTarget === true ? "target" : "plain";
  return (
    <PinnedCard
      id={passage.id}
      name={passage.name}
      place="pinned"
      onPin={onPin}
      href={href}
      as="h3"
      leading={<Icon name={`list-${passage.type}`} tone="primary" />}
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
