"use client";

import { type JSX, useCallback, useId } from "react";
import { changeHomePinAction } from "@/actions/home/home-pin-actions.ts";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { PinTable } from "@/components/pin-table.tsx";
import { PinnedCard } from "@/components/pinned-card.tsx";
import { STREAKS_ID } from "@/components/streaks-id.ts";
import { FolioDivider } from "@/components/ui/folio-divider.tsx";
import { FolioSection } from "@/components/ui/folio-section.tsx";
import { Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { PinnedTiles } from "@/components/ui/pinned-tiles.tsx";
import { SectionHead } from "@/components/ui/section-head.tsx";
import { usePinSaver } from "@/components/use-pin-saver.ts";
import {
  HOME_SECTION,
  type HomePin,
  type HomePinChange,
  type HomeSection,
  type HomeSectionView,
} from "@/home/home-pins.ts";
import {
  type PinEdge,
  pinRows,
  withPinChange,
} from "@/lists/list-pin-layout.ts";
import { CADENCE_COPY } from "@/ui/copy/cadence.ts";
import { HOME_COPY } from "@/ui/copy/home.ts";

const PLACE = "home-table";

const ICONS: Readonly<
  Record<HomeSection, "heart" | "list-date" | "repeat" | "swords">
> = {
  vitals: "heart",
  fight: "swords",
  daily: "repeat",
  weekly: "repeat",
  monthly: "repeat",
  "coming-up": "list-date",
};

// A pinned card's detail: when a cadence's streaks start, or the section's
// size.
function sectionDetail(section: HomeSection, size: string): string {
  if (section === "daily" || section === "weekly" || section === "monthly") {
    return CADENCE_COPY.words(section).starts;
  }
  return size;
}

// Home's sections (use-cases/home.md, use_case_home_pins): the pinned ones
// as cards the user arranges like the Library's, then a table of every
// section with its pin.
function HomePins({
  savedPins,
  sections,
}: {
  readonly savedPins: readonly HomePin[];
  readonly sections: Readonly<Record<HomeSection, HomeSectionView>>;
}): JSX.Element {
  const { pins, save, refocus } = usePinSaver(
    savedPins,
    withPinChange<HomeSection>,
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
    (id: HomeSection, pinned: boolean): void => {
      reportAsyncEventFailure(change({ kind: "pin", id, pinned }));
    },
    [change],
  );
  const pinFromCard = useCallback(
    (id: HomeSection, pinned: boolean): void => {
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
      const source = HOME_SECTION.safeParse(id).data;
      const destination = HOME_SECTION.optional().safeParse(target);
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
              {HOME_COPY.sectionCount(pins.length)}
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
                const { name } = HOME_COPY.sections[id];
                const { body, size } = sections[id];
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
                        <span className="text-muted text-sm">
                          {sectionDetail(id, size)}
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
          detail={HOME_COPY.sectionCount(HOME_SECTION.options.length)}
        />
        <PinTable
          labelledBy={tableHeadingId}
          place={PLACE}
          pinned={new Set(pins.map(({ id }) => id))}
          onPin={pin}
          rows={HOME_SECTION.options.map((id) => ({
            id,
            name: HOME_COPY.sections[id].name,
            icon: ICONS[id],
            type: HOME_COPY.sections[id].type,
            shows: HOME_COPY.sections[id].shows,
            size: sections[id].size,
          }))}
        />
      </FolioSection>
    </>
  );
}

export { HomePins };
