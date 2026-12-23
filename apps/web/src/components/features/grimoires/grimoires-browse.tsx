"use client";

import { type JSX, useCallback, useId, useState } from "react";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { Notice } from "@/components/base/form-message.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import {
  type GrimoireFolio,
  shownFolios,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { NewGrimoire } from "@/components/features/grimoires/new-grimoire.tsx";
import { PinnedGrimoireCard } from "@/components/features/grimoires/pinned-grimoire-card.tsx";
import { PinTable } from "@/components/features/pins/pin-table.tsx";
import { PinnedSection } from "@/components/features/pins/pinned-section.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { GrimoirePin } from "@/domain/features/grimoires/grimoire-pin.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { usePinSaver } from "@/hooks/features/pins/use-pin-saver.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import {
  pinRows,
  withPinChange,
} from "@/util/features/passages/passage-pin-layout.ts";

interface ShowsChange {
  readonly kind: "shows";
  readonly id: GrimoireId;
  readonly passages: readonly PassageId[] | null;
}

function withGrimoiresChange(
  pins: readonly GrimoirePin[],
  change: ShowsChange | PinChange<GrimoireId>,
): readonly GrimoirePin[] {
  if (change.kind === "shows") {
    return pins.map((pin) => {
      if (pin.id === change.id) {
        return { ...pin, shownPassageIds: change.passages };
      }
      return pin;
    });
  }
  const selections = new Map(pins.map((pin) => [pin.id, pin.shownPassageIds]));
  return withPinChange(pins, change).map((pin) => ({
    ...pin,
    shownPassageIds: selections.get(pin.id) ?? null,
  }));
}

function GrimoiresBrowse({
  entries,
  savedPins,
  folios,
}: {
  readonly entries: readonly GrimoireListEntry[];
  readonly savedPins: readonly GrimoirePin[];
  readonly folios: readonly GrimoireFolio[];
}): JSX.Element {
  const { pins, save, pin, move } = usePinSaver<
    GrimoireId,
    GrimoirePin,
    ShowsChange
  >({
    saved: savedPins,
    reduce: withGrimoiresChange,
    write: changeGrimoirePinAction,
    place: "grimoires-table",
    failed: GRIMOIRES_PAGE_COPY.failed,
  });
  const [showDeleted, setShowDeleted] = useState<boolean>(false);
  const tableHeadingId = useId();
  const choosePassages = useCallback(
    (id: GrimoireId, passages: readonly PassageId[] | null): void => {
      reportAsyncEventFailure(
        save({ kind: "shows", id, passages }, () =>
          setGrimoirePinPassagesAction(id, passages),
        ),
      );
    },
    [save],
  );
  const toggleDeleted = useCallback((): void => {
    setShowDeleted((shown) => !shown);
  }, []);
  const byId = new Map(entries.map((entry) => [entry.quest.id, entry]));
  const folioById = new Map(folios.map((folio) => [folio.id, folio]));
  const pinById = new Map(pins.map((each) => [each.id, each]));
  const shownById = new Map(
    pins.map(({ id, shownPassageIds }) => [
      id,
      shownFolios(folioById.get(id), shownPassageIds),
    ]),
  );
  const listed = entries.filter(
    ({ quest }) => showDeleted || quest.status !== "deleted",
  );
  let emptyText: string | undefined;
  if (listed.some(({ quest }) => quest.status === "active")) {
    emptyText = GRIMOIRES_PAGE_COPY.emptyPins;
  }
  let deletedLabel: string = GRIMOIRES_PAGE_COPY.showDeleted;
  if (showDeleted) {
    deletedLabel = GRIMOIRES_PAGE_COPY.hideDeleted;
  }
  return (
    <>
      <PinnedSection
        title={GRIMOIRES_PAGE_COPY.pinned}
        empty={emptyText}
        onMove={move}
        tiles={pinRows(pins).flatMap((row) =>
          row.flatMap((id) => {
            const entry = byId.get(id);
            if (entry === undefined) {
              return [];
            }
            const folio = folioById.get(id);
            const selected = pinById.get(id)?.shownPassageIds ?? null;
            const shown = shownById.get(id) ?? [];
            return [
              {
                id,
                label: entry.quest.name,
                paired:
                  row.length === 2 &&
                  row.every((each) => (shownById.get(each)?.length ?? 0) < 2),
                card: (
                  <PinnedGrimoireCard
                    entry={entry}
                    folio={folio}
                    selected={selected}
                    shown={shown}
                    onPin={pin}
                    onShow={choosePassages}
                  />
                ),
              },
            ];
          }),
        )}
      />
      <FolioSection aria-labelledby={tableHeadingId}>
        <SectionHead id={tableHeadingId} title={GRIMOIRES_PAGE_COPY.all} />
        {listed.length === 0 && <Notice>{GRIMOIRES_PAGE_COPY.none}</Notice>}
        {listed.length > 0 && (
          <PinTable
            labelledBy={tableHeadingId}
            place="grimoires-table"
            pinned={new Set(pinById.keys())}
            onPin={pin}
            rows={listed.map((entry) => {
              const { quest, resting, passageCount, openTasks, activity } =
                entry;
              return {
                id: quest.id,
                name: quest.name,
                glyph: <GrimoireSeal quest={quest} resting={resting} />,
                href: grimoirePath(quest.id),
                marks: <GrimoireMarks quest={quest} resting={resting} />,
                shows: GRIMOIRES_PAGE_COPY.contents(
                  passageCount,
                  openTasks,
                  activity,
                ),
                pinnable: quest.status === "active",
              };
            })}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <NewGrimoire />
          <Button
            variant="link"
            size="sm"
            onClick={toggleDeleted}
            aria-expanded={showDeleted}
          >
            {deletedLabel}
          </Button>
        </div>
      </FolioSection>
    </>
  );
}

export { GrimoiresBrowse };
