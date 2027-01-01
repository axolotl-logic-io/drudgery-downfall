"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import { Button } from "@/web/base/button.tsx";
import { Card, CardHeader } from "@/web/base/card.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { ReorderHandle } from "@/web/base/reorder-handle.tsx";
import { TilePlacement } from "@/web/base/tile-placement.tsx";
import { Heading } from "@/web/base/typography.tsx";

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
  const t = useTranslations();
  function toggle(): void {
    onPin(id, !pinned);
  }
  let label = t("goalOverview.pin", { name });
  let icon: "pin" | "pinned" = "pin";
  if (pinned) {
    label = t("goalOverview.unpin", { name });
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
      onClick={toggle}
    >
      <Icon name={icon} />
    </Button>
  );
}

function PinnedCard<Id extends string>({
  id,
  name,
  place,
  onPin,
  leading,
  details,
  children,
}: Omit<FolioPinProps<Id>, "pinned"> & {
  readonly leading: ReactNode;
  readonly details?: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const headingId = useId();
  return (
    <Card aria-labelledby={headingId} className="flex h-full min-w-0 flex-col">
      <CardHeader>
        <ReorderHandle id={id} text={name} />
        {leading}
        <Heading id={headingId} as="h3" size="part" className="ms-1 min-w-0 flex-auto">
          <span className="inline-flex min-h-target items-center">{name}</span>
        </Heading>
        {details}
        <FolioPin id={id} name={name} pinned={true} place={place} onPin={onPin} />
      </CardHeader>
      <TilePlacement id={id} />
      {children}
    </Card>
  );
}

export { FolioPin, PinnedCard };
