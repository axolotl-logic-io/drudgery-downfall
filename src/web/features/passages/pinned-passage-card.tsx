"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode, Ref } from "react";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { CardBody } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import type { PinChanger } from "@/web/features/passages/passage-summary.ts";
import { PinnedCard } from "@/web/features/pins/pinned-card.tsx";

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
  readonly dropTarget?: boolean;
  readonly ref?: Ref<HTMLElement>;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const tone: "plain" | "target" = dropTarget === true ? "target" : "plain";
  return (
    <PinnedCard
      id={passage.id}
      name={passageName(t, passage)}
      place="pinned"
      onPin={onPin}
      href={href}
      as="h3"
      leading={<Icon name={`list-${passage.type}`} tone="primary" />}
      details={<span className="text-sm whitespace-nowrap text-muted">{size}</span>}
      tone={tone}
      ref={ref}
    >
      <CardBody>{children}</CardBody>
    </PinnedCard>
  );
}

export { PinnedPassageCard };
