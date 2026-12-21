"use client";

import { type JSX, useCallback, useId } from "react";
import { changeHomePinAction } from "@/actions/home/home-pin-actions.ts";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { PinTable } from "@/client/shared/ui/pin-table.tsx";
import { PinnedCard } from "@/client/shared/ui/pinned-card.tsx";
import { PinnedTiles } from "@/client/shared/ui/pinned-tiles.tsx";
import { usePinSaver } from "@/client/shared/use-pin-saver.ts";
import {
  HOME_WIDGET,
  type HomePin,
  type HomePinChange,
  type HomeWidget,
} from "@/shared/domain/home/home-pins.ts";
import {
  type PinEdge,
  pinRows,
  withPinChange,
} from "@/shared/domain/passages/passage-pin-layout.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import type { HomeWidgetView } from "@/shared/presentation/home/home-widget-view.ts";
import { STREAKS_ID } from "@/shared/presentation/home/streaks-id.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { FolioSection } from "@/shared/presentation/ui/folio-section.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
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

// A pinned card's detail: when a cadence's streaks start, or the widget's
// size.
function widgetDetail(widget: HomeWidget, size: string): string {
  if (widget === "daily" || widget === "weekly" || widget === "monthly") {
    return CADENCE_COPY.words(widget).starts;
  }
  return size;
}

// Home's widgets: the pinned ones as cards the user arranges like the
// Grimoires page's, then a table of every widget with its pin.
function HomePins({
  savedPins,
  widgets,
}: {
  readonly savedPins: readonly HomePin[];
  readonly widgets: Readonly<Record<HomeWidget, HomeWidgetView>>;
}): JSX.Element {
  const { pins, save, refocus } = usePinSaver(
    savedPins,
    withPinChange<HomeWidget>,
    PLACE,
    HOME_COPY.pinFailed,
  );
  const pinnedHeadingId = useId();
  const tableHeadingId = useId();
  const change = useCallback(
    (each: HomePinChange): Promise<boolean> =>
      save(each, () => changeHomePinAction(each)),
    [save],
  );
  const pin = useCallback(
    (id: HomeWidget, pinned: boolean): void => {
      reportAsyncEventFailure(change({ kind: "pin", id, pinned }));
    },
    [change],
  );
  const pinFromCard = useCallback(
    (id: HomeWidget, pinned: boolean): void => {
      refocus(id);
      pin(id, pinned);
    },
    [pin, refocus],
  );
  const move = useCallback(
    (
      id: string,
      target: string | undefined,
      edge?: PinEdge,
    ): Promise<boolean> => {
      const source = HOME_WIDGET.safeParse(id).data;
      const destination = HOME_WIDGET.optional().safeParse(target);
      if (source === undefined || !destination.success) {
        return Promise.resolve(false);
      }
      return change({
        kind: "move",
        id: source,
        target: destination.data,
        edge,
      });
    },
    [change],
  );
  return (
    <>
      <FolioSection
        aria-labelledby={pinnedHeadingId}
        className="gap-2"
        id={STREAKS_ID}
      >
        <SectionHead
          id={pinnedHeadingId}
          title={HOME_COPY.pinned}
          detail={
            <>
              {HOME_COPY.widgetCount(pins.length)}
              {pins.length > 1 && (
                <>
                  {HOME_COPY.separator}
                  {HOME_COPY.drag}
                </>
              )}
            </>
          }
        />
        {pins.length === 0 && <Notice>{HOME_COPY.noPins}</Notice>}
        {pins.length > 0 && (
          <PinnedTiles
            label={HOME_COPY.pinned}
            onMove={move}
            className="items-stretch"
            tiles={pinRows(pins).flatMap((row) =>
              row.map((id) => {
                const { name } = HOME_COPY.widgets[id];
                const { body, size } = widgets[id];
                return {
                  id,
                  label: name,
                  paired: row.length === 2,
                  card: (
                    <PinnedCard
                      id={id}
                      name={name}
                      place="home-pinned"
                      onPin={pinFromCard}
                      heading="h3"
                      leading={
                        <Icon
                          name={ICONS[id]}
                          className="shrink-0 text-primary"
                        />
                      }
                      details={
                        <span className="min-w-0 text-muted text-sm">
                          {widgetDetail(id, size)}
                        </span>
                      }
                      className="h-full"
                    >
                      <div className="px-3 pt-1 pb-2">{body}</div>
                    </PinnedCard>
                  ),
                };
              }),
            )}
          />
        )}
      </FolioSection>
      <FolioDivider />
      <FolioSection
        aria-labelledby={tableHeadingId}
        className="gap-2"
        container={true}
      >
        <SectionHead
          id={tableHeadingId}
          title={HOME_COPY.all}
          detail={HOME_COPY.widgetCount(HOME_WIDGET.options.length)}
        />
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
            size: widgets[id].size,
          }))}
        />
      </FolioSection>
    </>
  );
}

export { HomePins };
