"use client";

import type { Route } from "next";
import Link from "next/link";
import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type Ref,
  useCallback,
  useId,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { Card, CardHeader } from "@/components/base/card.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { TilePlacement } from "@/components/base/tile-placement.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";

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
  let label = GRIMOIRE_OVERVIEW_COPY.pin(name);
  let icon: "pin" | "pinned" = "pin";
  if (pinned) {
    label = GRIMOIRE_OVERVIEW_COPY.unpin(name);
    icon = "pinned";
  }
  return (
    <Button
      variant="icon"
      size="sm"
      label={label}
      data-selected={pinned}
      data-pin-toggle={id}
      data-place={place}
      data-pinned={pinned}
      onClick={toggle}
    >
      <Icon name={icon} />
    </Button>
  );
}

const TITLE = "inline-flex min-h-target items-center";

function PinnedCard<Id extends string>({
  id,
  name,
  place,
  onPin,
  href,
  heading,
  leading,
  details,
  tone,
  ref,
  children,
}: Omit<FolioPinProps<Id>, "pinned"> & {
  // The name links to href, when the card's subject has a page of its own.
  readonly href?: Route | undefined;
  readonly heading: "h3" | "h4";
  readonly leading: ReactNode;
  readonly details?: ReactNode;
  readonly tone?: ComponentProps<typeof Card>["tone"];
  readonly ref?: Ref<HTMLElement> | undefined;
  readonly children: ReactNode;
}): JSX.Element {
  const headingId = useId();
  let title = <span className={TITLE}>{name}</span>;
  if (href !== undefined) {
    title = (
      <Link href={href} className={mergeClasses(TITLE, "hover:underline")}>
        {name}
      </Link>
    );
  }
  return (
    <Card
      aria-labelledby={headingId}
      className="flex h-full min-w-0 flex-col"
      tone={tone}
      ref={ref}
    >
      <CardHeader>
        <ReorderHandle id={id} text={name} />
        {leading}
        <Heading
          id={headingId}
          as={heading}
          size="part"
          className="ms-1 min-w-0 flex-auto"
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
      </CardHeader>
      <TilePlacement id={id} />
      {children}
    </Card>
  );
}

export { FolioPin, PinnedCard };
