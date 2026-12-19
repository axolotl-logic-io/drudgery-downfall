"use client";

import type { Route } from "next";
import Link from "next/link";
import { type JSX, type ReactNode, type Ref, useCallback, useId } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { ReorderHandle, TilePlacement } from "@/components/ui/placement.tsx";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";

interface FolioPinProps<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly pinned: boolean;
  readonly place: string;
  readonly onPin: (id: Id, pinned: boolean) => void;
}

function FolioPin<Id extends string>({
  id,
  name,
  pinned,
  place,
  onPin,
}: FolioPinProps<Id>): JSX.Element {
  const toggle = useCallback((): void => {
    onPin(id, !pinned);
  }, [id, onPin, pinned]);
  let label = QUEST_OVERVIEW_COPY.pin(name);
  let icon: "pin" | "pinned" = "pin";
  if (pinned) {
    label = QUEST_OVERVIEW_COPY.unpin(name);
    icon = "pinned";
  }
  return (
    <Button
      variant="quiet"
      className="in-[.pinned-head]:w-8 in-[.pinned-head]:min-w-8 shrink-0 px-0 text-muted hover:text-primary data-[pinned=true]:text-primary"
      aria-label={label}
      title={label}
      data-pin-toggle={id}
      data-place={place}
      data-pinned={pinned}
      onClick={toggle}
    >
      <Icon name={icon} />
    </Button>
  );
}

const TITLE = "inline-flex min-h-(--target-size) items-center";

function PinnedCard<Id extends string>({
  id,
  name,
  place,
  onPin,
  href,
  heading: Heading,
  leading,
  details,
  className = "",
  ref,
  children,
}: Omit<FolioPinProps<Id>, "pinned"> & {
  // The name links to href, when the card's subject has a page of its own.
  readonly href?: Route | undefined;
  readonly heading: "h3" | "h4";
  readonly leading: ReactNode;
  readonly details?: ReactNode;
  readonly className?: string;
  readonly ref?: Ref<HTMLElement> | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const headingId = useId();
  let title = <span className={TITLE}>{name}</span>;
  if (href !== undefined) {
    title = (
      <Link href={href} className={`${TITLE} hover:underline`}>
        {name}
      </Link>
    );
  }
  return (
    <Card
      aria-labelledby={headingId}
      className={`flex min-w-0 flex-col bg-surface p-0 shadow-control group-data-[tile-selected=true]/pinned-tile:border-primary ${className}`}
      ref={ref}
    >
      <div className="pinned-head flex flex-wrap items-center gap-x-1 border-line/50 border-b px-1.5 py-1">
        <ReorderHandle id={id} text={name} />
        {leading}
        <Heading
          id={headingId}
          className="wrap-anywhere min-w-0 flex-1 ps-1 font-heading font-semibold text-base leading-snug"
        >
          {title}
        </Heading>
        {details}
        <FolioPin
          id={id}
          name={name}
          pinned={true}
          place={place}
          onPin={onPin}
        />
      </div>
      <TilePlacement id={id} />
      {children}
    </Card>
  );
}

export { FolioPin, PinnedCard };
