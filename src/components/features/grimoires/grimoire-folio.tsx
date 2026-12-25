"use client";

import type { ComponentProps, JSX } from "react";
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
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { usePinSaver } from "@/hooks/features/pins/use-pin-saver.ts";
import {
  pinRows,
  withPinChange,
} from "@/util/features/passages/passage-pin-layout.ts";

const PINNED_COPY: typeof GRIMOIRE_OVERVIEW_COPY.pinned =
  GRIMOIRE_OVERVIEW_COPY.pinned;

// Pinned passages in their shared arrangement, stacked in reading order when
// the page is too narrow for paired cards. A task's handle drags it within its
// pinned passage or into another.
function PinnedPassages({
  grimoireId,
  pinned,
  moveGrimoires,
  tallies,
  hasPassages,
  onPin,
  onMove,
}: {
  readonly grimoireId: GrimoireId;
  readonly pinned: readonly (readonly PassageSummary[])[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  // Whether the grimoire has any passage to pin, which the hint needs.
  readonly hasPassages: boolean;
  readonly onPin: PinChanger;
  readonly onMove: ComponentProps<typeof PinnedSection>["onMove"];
}): JSX.Element {
  const empty: string | undefined = hasPassages ? PINNED_COPY.none : undefined;
  return (
    <ReorderGroup>
      <PinnedSection
        title={PINNED_COPY.title}
        empty={empty}
        onMove={onMove}
        tiles={pinned.flatMap((row) =>
          row.map(({ passage, href, content }) => {
            let card: JSX.Element;
            switch (content.kind) {
              case "essay":
                card = (
                  <EssayPassageSection
                    passage={passage}
                    href={href}
                    essay={content.essay}
                    onPin={onPin}
                  />
                );
                break;
              case "list":
                card = (
                  <EditablePassage
                    view="pinned"
                    grimoireId={grimoireId}
                    passage={passage}
                    contents={content.contents}
                    moveGrimoires={moveGrimoires}
                    href={href}
                    tallies={tallies}
                    onPin={onPin}
                  />
                );
                break;
              case "zotero":
                card = (
                  <PinnedZoteroReferences
                    passage={passage}
                    references={content.references}
                    href={href}
                    onPin={onPin}
                  />
                );
                break;
              default:
                card = content satisfies never;
            }
            return {
              id: passage.id,
              label: passage.name,
              paired: row.length === 2,
              card,
            };
          }),
        )}
      />
    </ReorderGroup>
  );
}

// The grimoire's passages on its Overview, under its name: the pinned passages
// in full, then a table of all the passages, with New passage under it. pins
// are the pinned passages' saved arrangement.
function GrimoireOverview({
  grimoireId,
  passages,
  pins: savedPins,
  moveGrimoires = NO_MOVE_GRIMOIRES,
  tallies,
  newPassageZotero,
}: {
  readonly grimoireId: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassagePin[];
  readonly moveGrimoires?: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  // Zotero setup in New passage, for the grimoire's owner alone.
  readonly newPassageZotero: NewPassageZotero | undefined;
}): JSX.Element {
  function write(change: PinChange<PassageId>): Promise<ActionResult> {
    return changePassagePinAction({ grimoireId, change });
  }
  const { pins, pin, move } = usePinSaver({
    saved: savedPins,
    reduce: withPinChange<PassageId>,
    write,
    place: "all-passages",
    failed: PASSAGES_COPY.unavailable,
  });
  const byId = new Map(passages.map((folio) => [folio.passage.id, folio]));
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
        grimoireId={grimoireId}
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
          <NewPassageDialog grimoireId={grimoireId} zotero={newPassageZotero} />
        }
      />
    </>
  );
}

export { GrimoireOverview };
