"use client";

import { type JSX, useId } from "react";
import { changeHomePinAction } from "@/actions/home/home-pin-actions.ts";
import { PinTable } from "@/client/shared/ui/pin-table.tsx";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import { PinnedSection } from "@/client/shared/ui/pinned-section.tsx";
import { usePinSaver } from "@/client/shared/use-pin-saver.ts";
import {
  HOME_WIDGET,
  type HomePin,
  type HomeWidget,
} from "@/shared/domain/home/home-pins.ts";
import {
  pinRows,
  withPinChange,
} from "@/shared/domain/passages/passage-pin-layout.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import type { HomeWidgetView } from "@/shared/presentation/home/home-widget-view.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import { FolioSection } from "@/shared/presentation/ui/folio-section.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";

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
                  leading={
                    <Icon name={ICONS[id]} className="shrink-0 text-primary" />
                  }
                  details={
                    <span className="min-w-0 text-muted text-sm">{detail}</span>
                  }
                >
                  <div className="px-3 pt-1 pb-2">{body}</div>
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
