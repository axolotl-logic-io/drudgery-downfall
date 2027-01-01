"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin, PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { TallyGoal } from "@/domain/features/tallies/tally.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { NO_MOVE_GOALS } from "@/shared/constants/goals.ts";
import { pinRows, withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { ReorderGroup } from "@/web/base/reorder-group.tsx";
import { EssayPassageSection } from "@/web/features/essays/essay-passage-section.tsx";
import { AllPassagesTable } from "@/web/features/goals/all-passages-table.tsx";
import { NewPassageDialog } from "@/web/features/goals/new-passage-dialog.tsx";
import type { NewPassageZotero } from "@/web/features/goals/new-passage-zotero.ts";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { passageName } from "@/web/features/passages/item-words.ts";
import type { PinChanger } from "@/web/features/passages/passage-summary.ts";
import { PinnedSection } from "@/web/features/pins/pinned-section.tsx";
import { usePinSaver } from "@/web/features/pins/use-pin-saver.ts";
import { PinnedZoteroReferences } from "@/web/features/zotero/pinned-zotero-references.tsx";

function PinnedPassages({
  goalId,
  pinned,
  moveGoals,
  tallies,
  onPin,
  onMove,
}: {
  readonly goalId: GoalId;
  readonly pinned: readonly (readonly PassageSummary[])[];
  readonly moveGoals: readonly MoveGoal[];
  readonly tallies: TallyGoal | undefined;
  readonly onPin: PinChanger;
  readonly onMove: ComponentProps<typeof PinnedSection>["onMove"];
}): JSX.Element {
  const t = useTranslations();
  return (
    <ReorderGroup>
      <PinnedSection
        title={t("goalOverview.pinned.title")}
        empty={t("goalOverview.pinned.none", {
          button: t("goalOverview.pinAction"),
          list: t("goalOverview.allPassages.title"),
        })}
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
                    goalId={goalId}
                    passage={passage}
                    contents={content.contents}
                    moveGoals={moveGoals}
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
              label: passageName(t, passage),
              paired: row.length === 2,
              card,
            };
          }),
        )}
      />
    </ReorderGroup>
  );
}

function GoalOverview({
  goalId,
  passages,
  pins: savedPins,
  moveGoals = NO_MOVE_GOALS,
  tallies,
  newPassageZotero,
}: {
  readonly goalId: GoalId;
  readonly passages: readonly PassageSummary[];
  readonly pins: readonly PassagePin[];
  readonly moveGoals?: readonly MoveGoal[];
  readonly tallies: TallyGoal | undefined;
  readonly newPassageZotero: NewPassageZotero | undefined;
}): JSX.Element {
  const t = useTranslations();
  function write(change: PinChange<PassageId>): Promise<ActionResult> {
    return changePassagePinAction({ goalId, change });
  }
  const { pins, pin, move } = usePinSaver({
    saved: savedPins,
    reduce: withPinChange<PassageId>,
    write,
    place: "all-passages",
    failed: t("passages.pinFailed"),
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
        goalId={goalId}
        pinned={pinnedRows}
        moveGoals={moveGoals}
        tallies={tallies}
        onPin={pin}
        onMove={move}
      />
      <AllPassagesTable
        passages={passages}
        pins={pins.map(({ id }) => id)}
        onPin={pin}
        newPassage={<NewPassageDialog goalId={goalId} zotero={newPassageZotero} />}
      />
    </>
  );
}

export { GoalOverview };
