"use client";

import { type ComponentProps, type JSX, useCallback } from "react";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import { ReorderGroup } from "@/components/base/reorder-group.tsx";
import { EssayPassageSection } from "@/components/features/essays/essay-passage-section.tsx";
import { AllPassagesTable } from "@/components/features/grimoires/all-passages-table.tsx";
import { NewPassageDialog } from "@/components/features/grimoires/new-passage-dialog.tsx";
import type { NewPassageZotero } from "@/components/features/grimoires/new-passage-zotero.ts";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import type {
  PassageSummary,
  PinChanger,
} from "@/components/features/passages/passage-summary.ts";
import { PinnedSection } from "@/components/features/pins/pinned-section.tsx";
import { PinnedZoteroReferences } from "@/components/features/zotero/pinned-zotero-references.tsx";
import { NO_MOVE_GRIMOIRES } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  PassagePin,
  PinChange,
} from "@/domain/features/passages/passage-pin-layout.ts";
import type { TallyGrimoire } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PinActionResult } from "@/domain/shared/pins.ts";
import { usePinSaver } from "@/hooks/features/pins/use-pin-saver.ts";
import {
  pinRows,
  withPinChange,
} from "@/util/features/passages/passage-pin-layout.ts";

const PINNED_COPY: typeof GRIMOIRE_OVERVIEW_COPY.pinned =
  GRIMOIRE_OVERVIEW_COPY.pinned;

// Pinned lists in their shared arrangement, stacked in reading order
// when the page is too narrow for paired cards. A task's handle drags it
// within its pinned list or into another.
function PinnedPassages({
  questId,
  pinned,
  moveGrimoires,
  tallies,
  hasPassages,
  onPin,
  onMove,
}: {
  readonly questId: GrimoireId;
  readonly pinned: readonly (readonly PassageSummary[])[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  // Whether the quest has any list to pin, which the hint needs.
  readonly hasPassages: boolean;
  readonly onPin: PinChanger;
  readonly onMove: ComponentProps<typeof PinnedSection>["onMove"];
}): JSX.Element {
  let empty: string | undefined;
  if (hasPassages) {
    empty = PINNED_COPY.none;
  }
  return (
    <ReorderGroup>
      <PinnedSection
        title={PINNED_COPY.title}
        empty={empty}
        onMove={onMove}
        tiles={pinned.flatMap((row) =>
          row.map(({ list, contents, href, zotero, essay }) => {
            let card: JSX.Element;
            if (essay !== undefined) {
              card = (
                <EssayPassageSection
                  list={list}
                  href={href}
                  essay={essay}
                  onPin={onPin}
                />
              );
            } else if (zotero === undefined) {
              card = (
                <EditablePassage
                  view="pinned"
                  questId={questId}
                  list={list}
                  contents={contents}
                  moveGrimoires={moveGrimoires}
                  href={href}
                  tallies={tallies}
                  onPin={onPin}
                />
              );
            } else {
              card = (
                <PinnedZoteroReferences
                  list={list}
                  references={zotero}
                  href={href}
                  onPin={onPin}
                />
              );
            }
            return {
              id: list.id,
              label: list.name,
              paired: row.length === 2,
              card,
            };
          }),
        )}
      />
    </ReorderGroup>
  );
}

// The quest's lists on its Overview, under its name: the pinned lists in
// full, then a table of all the lists, with New list under it. pins are
// the pinned lists' saved arrangement.
function GrimoireOverview({
  questId,
  passages,
  pins: savedPins,
  moveGrimoires = NO_MOVE_GRIMOIRES,
  tallies,
  newPassageZotero,
}: {
  readonly questId: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassagePin[];
  readonly moveGrimoires?: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  // Zotero setup in New list, for the quest's owner alone.
  readonly newPassageZotero: NewPassageZotero | undefined;
}): JSX.Element {
  const write = useCallback(
    (change: PinChange<PassageId>): Promise<PinActionResult> =>
      changePassagePinAction({ questId, change }),
    [questId],
  );
  const { pins, pin, move } = usePinSaver({
    saved: savedPins,
    reduce: withPinChange<PassageId>,
    write,
    place: "all-lists",
    failed: PASSAGES_COPY.unavailable,
  });
  const byId = new Map(passages.map((folio) => [folio.list.id, folio]));
  const pinnedRows = pinRows(pins).map((row) =>
    row.flatMap((id) => {
      const folio = byId.get(id);
      if (folio === undefined) {
        return [];
      }
      return [folio];
    }),
  );
  return (
    <>
      <PinnedPassages
        questId={questId}
        pinned={pinnedRows}
        moveGrimoires={moveGrimoires}
        tallies={tallies}
        hasPassages={passages.length > 0}
        onPin={pin}
        onMove={move}
      />
      <AllPassagesTable
        passages={passages}
        pins={pins.map(({ id }) => id)}
        onPin={pin}
        newPassage={
          <NewPassageDialog grimoireId={questId} zotero={newPassageZotero} />
        }
      />
    </>
  );
}

export { GrimoireOverview };
