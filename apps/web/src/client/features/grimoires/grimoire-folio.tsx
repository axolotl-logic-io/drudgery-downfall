"use client";

import {
  type JSX,
  startTransition,
  useCallback,
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
} from "react";
import {
  pinPassageAction,
  placePinnedPassageAction,
} from "@/actions/passages/passage-pin-actions.ts";
import { EssayPassageSection } from "@/client/features/essays/essay-passage-section.tsx";
import { AllPassagesTable } from "@/client/features/grimoires/all-passages-table.tsx";
import { NewPassageDialog } from "@/client/features/grimoires/new-passage-dialog.tsx";
import { EditablePassage } from "@/client/features/passages/editable-passage.tsx";
import { PinnedZoteroReferences } from "@/client/features/zotero/zotero-references.tsx";
import { PinnedTiles } from "@/client/shared/ui/pinned-tiles.tsx";
import { ReorderGroup } from "@/client/shared/ui/reorder-group.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/shared/domain/passages/passage.ts";
import {
  type PassagePin,
  type PinEdge,
  pinRows,
  withPinChange,
} from "@/shared/domain/passages/passage-pin-layout.ts";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import type { NewPassageZotero } from "@/shared/presentation/grimoires/new-passage-zotero.ts";
import {
  PassageCount,
  PassageCountSeparator,
} from "@/shared/presentation/passages/passage-heading.tsx";
import type {
  PassageSummary,
  PinChanger,
} from "@/shared/presentation/passages/passage-summary.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import {
  FolioSection,
  FolioSectionHeading,
} from "@/shared/presentation/ui/folio-section.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const NO_MOVE_GRIMOIRES: readonly MoveGrimoire[] = [];

const PINNED_COPY: typeof GRIMOIRE_OVERVIEW_COPY.pinned =
  GRIMOIRE_OVERVIEW_COPY.pinned;

// Pinned lists in their shared arrangement, stacked in reading order
// when the page is too narrow for paired cards. A spell's handle drags it
// within its pinned list or into another.
function PinnedPassages({
  questId,
  pinned,
  moveGrimoires,
  tallies,
  today,
  hasPassages,
  onPin,
  onMove,
}: {
  readonly questId: GrimoireId;
  readonly pinned: readonly (readonly PassageSummary[])[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  readonly today: LocalDate | undefined;
  // Whether the quest has any list to pin, which the hint needs.
  readonly hasPassages: boolean;
  readonly onPin: PinChanger;
  readonly onMove: (
    id: string,
    target: string | undefined,
    edge?: PinEdge,
  ) => Promise<boolean>;
}): JSX.Element {
  const headingId = useId();
  const count = pinned.flat().length;
  return (
    <FolioSection aria-labelledby={headingId}>
      <div className="after:border-t-(length:--rule-width) flex flex-wrap items-baseline gap-x-2 after:min-w-4 after:flex-1 after:self-center after:border-line/45">
        <FolioSectionHeading id={headingId}>
          {PINNED_COPY.title}{" "}
          <PassageCount className="text-sm">
            {PINNED_COPY.count(count)}
          </PassageCount>
        </FolioSectionHeading>
        {count > 1 && (
          <p className="inline-flex items-baseline gap-1 font-body font-normal text-muted text-sm normal-case tracking-normal [&_.icon]:self-center">
            <PassageCountSeparator /> {PINNED_COPY.dragHint.before}{" "}
            <Icon name="grip" /> {PINNED_COPY.dragHint.after}
          </p>
        )}
      </div>
      {count === 0 && hasPassages && (
        <p className="text-muted text-sm">{PINNED_COPY.none}</p>
      )}
      <ReorderGroup>
        <PinnedTiles
          label={PINNED_COPY.title}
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
                    today={today}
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
    </FolioSection>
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
  today,
}: {
  readonly questId: GrimoireId;
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassagePin[];
  readonly moveGrimoires?: readonly MoveGrimoire[];
  readonly tallies: TallyGrimoire | undefined;
  // Zotero setup in New list, for the quest's owner alone.
  readonly newPassageZotero: NewPassageZotero | undefined;
  // The quest's today, which its dates are shown against.
  readonly today: LocalDate | undefined;
}): JSX.Element {
  const [pins, showPinChange] = useOptimistic(savedPins, withPinChange);
  const notify = useNotification();
  // A list unpinned from its own pin, whose row's pin takes focus once its
  // pinned list is gone.
  const unpinnedRef = useRef<PassageId | undefined>(undefined);
  useLayoutEffect(() => {
    const id = unpinnedRef.current;
    if (id === undefined || pins.some((entry) => entry.id === id)) {
      return;
    }
    unpinnedRef.current = undefined;
    if (document.activeElement !== document.body) {
      return;
    }
    document
      .querySelector<HTMLButtonElement>(
        `[data-pin-toggle="${id}"][data-place="all-lists"]`,
      )
      ?.focus();
  });
  const pin = useCallback(
    (id: PassageId, pinned: boolean): void => {
      notify(undefined);
      if (!pinned) {
        unpinnedRef.current = id;
      }
      startTransition(async () => {
        showPinChange({ kind: "pin", id, pinned });
        const result = await pinPassageAction(questId, id, pinned);
        if (!result.ok) {
          notify(result.message, { error: true });
        }
      });
    },
    [notify, questId, showPinChange],
  );
  const move = useCallback(
    (
      id: string,
      target: string | undefined,
      edge?: PinEdge,
    ): Promise<boolean> => {
      const moved = PASSAGE_ID.safeParse(id).data;
      const destination = PASSAGE_ID.optional().safeParse(target);
      if (moved === undefined || !destination.success) {
        return Promise.resolve(false);
      }
      notify(undefined);
      return new Promise<boolean>((saved) => {
        startTransition(async () => {
          showPinChange({
            kind: "move",
            id: moved,
            target: destination.data,
            edge,
          });
          const result = await placePinnedPassageAction(
            questId,
            moved,
            destination.data,
            edge,
          );
          if (!result.ok) {
            notify(result.message, { error: true });
          }
          saved(result.ok);
        });
      });
    },
    [notify, questId, showPinChange],
  );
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
        today={today}
        hasPassages={passages.length > 0}
        onPin={pin}
        onMove={move}
      />
      {passages.length > 0 && <FolioDivider />}
      <AllPassagesTable
        passages={passages}
        pins={pins.map(({ id }) => id)}
        today={today}
        onPin={pin}
        newPassage={
          <NewPassageDialog grimoireId={questId} zotero={newPassageZotero} />
        }
      />
    </>
  );
}

export { GrimoireOverview };
