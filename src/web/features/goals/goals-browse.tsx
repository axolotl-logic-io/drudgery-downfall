"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import {
  changeGoalPinAction,
  setGoalPinPassagesAction,
} from "@/actions/features/goals/goal-pin-actions.ts";
import type { GoalListEntry } from "@/domain/features/goals/goal-list.ts";
import type { GoalPin } from "@/domain/features/goals/goal-pin.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinChange } from "@/domain/features/pins/pin-layout.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { NEW_GOAL_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import type { GoalFolio } from "@/shared/features/goals/goals-view.ts";
import { pinRows, withPinChange } from "@/shared/features/pins/pin-layout.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { shownFolios } from "@/web/features/goals/goal-folios.ts";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";
import { PinnedGoalCard } from "@/web/features/goals/pinned-goal-card.tsx";
import { PinTable } from "@/web/features/pins/pin-table.tsx";
import { PinnedSection } from "@/web/features/pins/pinned-section.tsx";
import { usePinSaver } from "@/web/features/pins/use-pin-saver.ts";

/** The goals that the list leaves out until someone asks for them. */
const HIDDEN: ReadonlySet<GoalStatus> = new Set(["postponed", "deleted"]);

interface ShowsChange {
  readonly kind: "shows";
  readonly id: GoalId;
  readonly passages: readonly PassageId[];
}

function withGoalsChange(
  pins: readonly GoalPin[],
  change: ShowsChange | PinChange<GoalId>,
): readonly GoalPin[] {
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

function GoalsBrowse({
  entries,
  savedPins,
  folios,
}: {
  readonly entries: readonly GoalListEntry[];
  readonly savedPins: readonly GoalPin[];
  readonly folios: readonly GoalFolio[];
}): JSX.Element {
  const t = useTranslations();
  const { pins, save, pin, move } = usePinSaver<GoalId, GoalPin, ShowsChange>({
    saved: savedPins,
    reduce: withGoalsChange,
    write: changeGoalPinAction,
    place: "goals-table",
    failed: t("goalsPage.failed"),
  });
  const [showHidden, setShowHidden] = useState<boolean>(false);
  const tableHeadingId = useId();
  function choosePassages(id: GoalId, passages: readonly PassageId[]): void {
    reportAsyncEventFailure(
      save({ kind: "shows", id, passages }, () =>
        setGoalPinPassagesAction({ goalId: id, passageIds: passages }),
      ),
    );
  }
  function toggleHidden(): void {
    setShowHidden((shown) => !shown);
  }
  const byId = new Map(entries.map((entry) => [entry.goal.id, entry]));
  const folioById = new Map(folios.map((folio) => [folio.id, folio]));
  const pinById = new Map(pins.map((each) => [each.id, each]));
  const shownById = new Map(
    pins.map(({ id, shownPassageIds }) => [id, shownFolios(folioById.get(id), shownPassageIds)]),
  );
  const active = entries.filter(({ goal }) => goal.status === "active").length;
  const listed = entries.filter(({ goal }) => showHidden || !HIDDEN.has(goal.status));
  const hasHidden = entries.some(({ goal }) => HIDDEN.has(goal.status));
  const emptyText: string | undefined = listed.some(({ goal }) => goal.status === "active")
    ? t("goalsPage.emptyPins", {
        button: t("goalOverview.pinAction"),
        list: t("goalsPage.all"),
      })
    : undefined;
  return (
    <>
      <PinnedSection
        title={t("goalsPage.pinned")}
        empty={emptyText}
        onMove={move}
        tiles={pinRows(pins).flatMap((row) =>
          row.flatMap((id) => {
            const entry = byId.get(id);
            if (entry === undefined) {
              return [];
            }
            const folio = folioById.get(id);
            const shown = shownById.get(id) ?? [];
            return [
              {
                id,
                label: entry.goal.name,
                paired:
                  row.length === 2 && row.every((each) => (shownById.get(each)?.length ?? 0) < 2),
                card: (
                  <PinnedGoalCard
                    entry={entry}
                    folio={folio}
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
        <SectionHead
          id={tableHeadingId}
          title={t("goalsPage.all")}
          detail={t("goalsPage.activeCount", { count: active, max: ACTIVE_GOALS_MAX })}
        />
        {listed.length === 0 && (
          <Notice>
            {hasHidden
              ? t("goalsPage.allHidden", {
                  show: t("goalsPage.showHidden"),
                  button: t("newGoal.open"),
                })
              : t("goalsPage.none", { button: t("newGoal.open") })}
          </Notice>
        )}
        {listed.length > 0 && (
          <PinTable
            labelledBy={tableHeadingId}
            place="goals-table"
            pinned={new Set(pinById.keys())}
            onPin={pin}
            rows={listed.map((entry) => {
              const { goal, habitCount, openTasks, activity } = entry;
              return {
                id: goal.id,
                name: goal.name,
                glyph: <GoalSeal goal={goal} />,
                href: goalPath(goal.id),
                note: goal.motivation,
                marks: <GoalMarks goal={goal} />,
                shows: t("goalsPage.contents", {
                  habits: habitCount,
                  tasks: openTasks,
                  activity,
                }),
                pinnable: goal.status === "active",
              };
            })}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={NEW_GOAL_PATH}
            {...buttonAppearance({ variant: "secondary", size: "sm", className: "shrink-0" })}
          >
            <Icon name="plus" />
            {t("newGoal.open")}
          </Link>
          {hasHidden && (
            <Button variant="link" size="sm" onClick={toggleHidden} aria-expanded={showHidden}>
              {showHidden ? t("goalsPage.hideHidden") : t("goalsPage.showHidden")}
            </Button>
          )}
        </div>
      </FolioSection>
    </>
  );
}

export { GoalsBrowse };
