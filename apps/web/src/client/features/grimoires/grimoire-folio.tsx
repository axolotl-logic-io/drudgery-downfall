"use client";

import { type ComponentProps, type JSX, useCallback } from "react";
import {
  pinPassageAction,
  placePinnedPassageAction,
} from "@/actions/passages/passage-pin-actions.ts";
import { EssayPassageSection } from "@/client/features/essays/essay-passage-section.tsx";
import { AllPassagesTable } from "@/client/features/grimoires/all-passages-table.tsx";
import { NewPassageDialog } from "@/client/features/grimoires/new-passage-dialog.tsx";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import { PinnedZoteroReferences } from "@/client/features/zotero/zotero-references.tsx";
import { PinnedSection } from "@/client/shared/ui/pinned-section.tsx";
import { ReorderGroup } from "@/client/shared/ui/reorder-group.tsx";
import { usePinSaver } from "@/client/shared/use-pin-saver.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { PinActionResult } from "@/shared/contracts/pins.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import {
  type PassagePin,
  type PinChange,
  pinRows,
  withPinChange,
} from "@/shared/domain/passages/passage-pin-layout.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import type { NewPassageZotero } from "@/shared/presentation/grimoires/new-passage-zotero.ts";
import type {
  PassageSummary,
  PinChanger,
} from "@/shared/presentation/passages/passage-summary.ts";

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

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
    (change: PinChange<PassageId>): Promise<PinActionResult> => {
      if (change.kind === "pin") {
        return pinPassageAction(questId, change.id, change.pinned);
      }
      const { id, target, edge } = change;
      return placePinnedPassageAction(questId, id, target, edge);
    },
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
