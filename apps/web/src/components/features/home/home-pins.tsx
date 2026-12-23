"use client";

import { type JSX, useId } from "react";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { CardBody } from "@/components/base/card.tsx";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import { STREAKS_ID } from "@/components/features/home/streaks-id.ts";
import { PinTable } from "@/components/features/pins/pin-table.tsx";
import { PinnedCard } from "@/components/features/pins/pinned-card.tsx";
import { PinnedSection } from "@/components/features/pins/pinned-section.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import {
  HOME_WIDGET,
  type HomePin,
  type HomeWidget,
} from "@/domain/features/home/home-pins.ts";
import { usePinSaver } from "@/hooks/features/pins/use-pin-saver.ts";
import {
  pinRows,
  withPinChange,
} from "@/util/features/passages/passage-pin-layout.ts";

const PLACE = "home-table";

const ICONS: Readonly<
  Record<HomeWidget, "checklist" | "heart" | "repeat" | "swords">
> = {
  vitals: "heart",
  fight: "swords",
  activities: "checklist",
  daily: "repeat",
  weekly: "repeat",
  monthly: "repeat",
};

// Home's widgets: the pinned ones as cards the user arranges like the
// Grimoires page's, then a table of every widget with its pin.
function HomePins({
  savedPins,
  widgets,
}: {
  readonly savedPins: readonly HomePin[];
  readonly widgets: Readonly<Record<HomeWidget, HomeWidgetView>>;
}): JSX.Element {
  const { pins, pin, move } = usePinSaver({
    saved: savedPins,
    reduce: withPinChange<HomeWidget>,
    write: changeHomePinAction,
    place: PLACE,
    failed: HOME_COPY.pinFailed,
  });
  const tableHeadingId = useId();
  return (
    <>
      <PinnedSection
        id={STREAKS_ID}
        title={HOME_COPY.pinned}
        empty={HOME_COPY.noPins}
        onMove={move}
        tiles={pinRows(pins).flatMap((row) =>
          row.map((id) => {
            const { name } = HOME_COPY.widgets[id];
            const { body, detail } = widgets[id];
            return {
              id,
              label: name,
              paired: row.length === 2,
              card: (
                <PinnedCard
                  id={id}
                  name={name}
                  place="home-pinned"
                  onPin={pin}
                  heading="h3"
                  leading={<Icon name={ICONS[id]} tone="primary" />}
                  details={
                    <span className="min-w-0 text-sm text-muted">{detail}</span>
                  }
                >
                  <CardBody padding="dense">{body}</CardBody>
                </PinnedCard>
              ),
            };
          }),
        )}
      />
      <FolioSection aria-labelledby={tableHeadingId}>
        <SectionHead id={tableHeadingId} title={HOME_COPY.all} />
        <PinTable
          labelledBy={tableHeadingId}
          place={PLACE}
          pinned={new Set(pins.map(({ id }) => id))}
          onPin={pin}
          rows={HOME_WIDGET.options.map((id) => ({
            id,
            name: HOME_COPY.widgets[id].name,
            glyph: <Icon name={ICONS[id]} />,
            type: HOME_COPY.widgets[id].type,
            shows: HOME_COPY.widgets[id].shows,
          }))}
        />
      </FolioSection>
    </>
  );
}

export { HomePins };
