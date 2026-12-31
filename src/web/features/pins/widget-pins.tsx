"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, type ReactNode, useId } from "react";
import type { PassagePin, PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { pinRows, withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";
import { Card, CardBody } from "@/web/base/card.tsx";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { PinTable } from "@/web/features/pins/pin-table.tsx";
import { PinnedCard } from "@/web/features/pins/pinned-card.tsx";
import { PinnedSection } from "@/web/features/pins/pinned-section.tsx";
import { usePinSaver } from "@/web/features/pins/use-pin-saver.ts";

interface WidgetView {
  readonly body: ReactNode;
  readonly detail?: ReactNode;
}

interface PinnableWidget<Id extends string> extends WidgetView {
  readonly id: Id;
  readonly name: string;
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly type: string;
  readonly shows: string;
  /** The body reaches the edges of its card. */
  readonly isFlush?: boolean;
}

/** The widgets that someone has pinned to a page, above a table of all of them. */
function WidgetPins<Id extends string>({
  page,
  savedPins,
  widgets,
  changePin,
  failed,
}: {
  readonly page: string;
  readonly savedPins: readonly PassagePin<Id>[];
  readonly widgets: readonly PinnableWidget<Id>[];
  readonly changePin: (change: PinChange<Id>) => Promise<ActionResult>;
  readonly failed: string;
}): JSX.Element {
  const t = useTranslations();
  const tablePlace = `${page}-table`;
  const { pins, pin, move } = usePinSaver({
    saved: savedPins,
    reduce: withPinChange<Id>,
    write: changePin,
    place: tablePlace,
    failed,
  });
  const tableHeadingId = useId();
  return (
    <>
      <PinnedSection
        title={t("home.pinned")}
        empty={t("home.noPins", {
          button: t("grimoireOverview.pinAction"),
          list: t("home.all"),
        })}
        onMove={move}
        tiles={pinRows(pins).flatMap((row) =>
          widgets
            .filter(({ id }) => row.includes(id))
            .toSorted((a, b) => row.indexOf(a.id) - row.indexOf(b.id))
            .map(({ id, name, icon, body, detail, isFlush }) => ({
              id,
              label: name,
              paired: row.length === 2,
              card: (
                <PinnedCard
                  id={id}
                  name={name}
                  place={`${page}-pinned`}
                  onPin={pin}
                  as="h3"
                  leading={<Icon name={icon} tone="primary" />}
                  details={<span className="min-w-0 text-sm text-muted">{detail}</span>}
                >
                  {isFlush === true ? body : <CardBody>{body}</CardBody>}
                </PinnedCard>
              ),
            })),
        )}
      />
      <FolioSection aria-labelledby={tableHeadingId}>
        <SectionHead id={tableHeadingId} title={t("home.all")} />
        <PinTable
          labelledBy={tableHeadingId}
          place={tablePlace}
          pinned={new Set(pins.map(({ id }) => id))}
          onPin={pin}
          rows={widgets.map(({ id, name, icon, type, shows, body, isFlush }) => ({
            id,
            name,
            glyph: <Icon name={icon} />,
            type,
            shows,
            dialog:
              isFlush === true ? (
                <Card as="div" className="flex shrink-0 overflow-hidden">
                  {body}
                </Card>
              ) : (
                body
              ),
          }))}
        />
      </FolioSection>
    </>
  );
}

export type { PinnableWidget, WidgetView };
export { WidgetPins };
