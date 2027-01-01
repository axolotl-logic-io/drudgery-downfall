"use client";

import { useTranslations } from "next-intl";
import { type JSX, type RefObject, useId, useOptimistic, useRef, useState } from "react";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { goalHistoryPath } from "@/shared/features/goals/goal-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { NewEssayDialog } from "@/web/features/goals/new-essay-dialog.tsx";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import { passageSize } from "@/web/features/passages/passage-summary.ts";
import type { PassageProps, TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskDialog } from "@/web/features/passages/task-dialog.tsx";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { GoalHabits } from "@/web/features/streaks/goal-habits.tsx";
import type { Mark } from "@/web/features/streaks/mark.ts";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";

type ListSummary = PassageSummary & {
  readonly content: Extract<PassageSummary["content"], { readonly kind: "list" }>;
};

function isList(summary: PassageSummary): summary is ListSummary {
  return summary.content.kind === "list";
}

function withHabitMark(goal: HabitGoal, change: Mark): HabitGoal {
  return {
    ...goal,
    habits: goal.habits.map((record) =>
      record.habit.taskNumber === change.number ? withMark(record, change, goal.today) : record,
    ),
  };
}

/** The goal's habits, which people can count, change and reorder in place. */
function Habits({
  goal: saved,
  goalId,
  passage,
  contents,
  moveGoals,
  addRef,
}: PassageProps & { readonly goal: HabitGoal }): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const [dialog, setDialog] = useState<TaskDialogChoice | undefined>();
  const [goal, showMark] = useOptimistic(saved, withHabitMark);
  const mark = useHabitMarks();
  const changes = usePassageChanges(goalId);
  const { runOn, busy } = changes;
  const { run, place } = useTaskRuns({ passage, contents, runOn, fallback: addRef });
  const count = goal.habits.length;
  return (
    <>
      <FolioSection aria-labelledby={headingId} className="@container" hidden={count === 0}>
        <SectionHead
          id={headingId}
          title={t("passages.kinds.habit")}
          detail={t("habitWords.passageSize", { count })}
        />
        <GoalHabits
          goal={goal}
          passage={passage}
          busy={busy}
          onSave={run}
          onOpen={setDialog}
          onMove={place}
          onMark={(change, today): void => {
            reportAsyncEventFailure(
              mark(change, today, () => {
                showMark(change);
              }),
            );
          }}
        />
      </FolioSection>
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog}
          passage={passage}
          contents={contents}
          goalId={goalId}
          moveGoals={moveGoals}
          changes={changes}
          onSave={run}
          fallback={addRef}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}

/** Adds a task of either kind. */
function AddItem({
  addRef,
  goalId,
  summary: { passage, content },
  other,
}: {
  readonly addRef: RefObject<HTMLButtonElement | null>;
  readonly goalId: GoalId;
  readonly summary: ListSummary;
  /** The list for the other kind of task, which the form then offers too. */
  readonly other?: ListSummary | undefined;
}): JSX.Element {
  const t = useTranslations();
  const [isAdding, setIsAdding] = useState(false);
  const { runOn } = usePassageChanges(goalId);
  return (
    <>
      <Button
        ref={addRef}
        variant="chip"
        size="sm"
        icon="plus"
        data-add={true}
        aria-haspopup="dialog"
        onClick={(): void => {
          setIsAdding(true);
        }}
      >
        {t(`${itemWords(passage.type)}.addTask`)}
      </Button>
      {isAdding === true && (
        <TaskDialog
          passage={passage}
          contents={content.contents}
          other={other && { passage: other.passage, contents: other.content.contents }}
          onSave={runOn}
          finalFocus={(): false => {
            addRef.current?.focus();
            return false;
          }}
          onClosed={(): void => {
            setIsAdding(false);
          }}
        />
      )}
    </>
  );
}

/** The goal's essays, which each have a page of their own. */
function Writing({ passages }: { readonly passages: readonly PassageSummary[] }): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <FolioSection aria-labelledby={headingId}>
      <SectionHead id={headingId} title={t("goalContents.writing")} />
      <ul className="divide-y divide-line-row">
        {passages.map((summary) => {
          const { passage, href } = summary;
          return (
            <li key={passage.id} className="flex items-start gap-2 py-2">
              <Icon name={`list-${passage.type}`} tone="primary" />
              <span className="min-w-0 flex-1">
                <TextLink
                  href={href}
                  quiet={true}
                  className="inline-flex min-h-6 items-center wrap-anywhere"
                >
                  {passageName(t, passage)}
                </TextLink>
                <span className="block text-sm text-muted">
                  {t(`passages.kinds.${passage.type}`)} · {passageSize(t, summary)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </FolioSection>
  );
}

function hasOpenItems({ content }: ListSummary): boolean {
  return shownTasks(content.contents).length > 0;
}

/** Everything in a goal that isn't finished. Its history has the rest. */
function GoalContents({
  goalId,
  passages,
  habits,
  moveGoals,
}: {
  readonly goalId: GoalId;
  /** In the order of their kinds: habits, tasks, then the rest. */
  readonly passages: readonly PassageSummary[];
  readonly habits: HabitGoal;
  readonly moveGoals: readonly MoveGoal[];
}): JSX.Element {
  const t = useTranslations();
  const addRef = useRef<HTMLButtonElement>(null);
  const lists = passages.filter(isList);
  const writing = passages.filter((summary) => !isList(summary));
  const habitList = lists.find(({ passage }) => passage.type === "habit");
  const taskList = lists.find(({ passage }) => passage.type === "task");
  const isEmpty = writing.length === 0 && !lists.some(hasOpenItems);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {taskList !== undefined && (
          <AddItem addRef={addRef} goalId={goalId} summary={taskList} other={habitList} />
        )}
        <NewEssayDialog goalId={goalId} />
        <TextLink
          href={goalHistoryPath(goalId)}
          className="ms-auto inline-flex min-h-target items-center"
        >
          {t("goalHistory.open")}
        </TextLink>
      </div>
      {isEmpty && <EmptyText>{t("goalContents.empty")}</EmptyText>}
      {habitList !== undefined && (
        <Habits
          addRef={addRef}
          goal={habits}
          goalId={goalId}
          passage={habitList.passage}
          contents={habitList.content.contents}
          moveGoals={moveGoals}
        />
      )}
      {taskList !== undefined && (
        <EditablePassage
          addRef={addRef}
          goalId={goalId}
          passage={taskList.passage}
          contents={taskList.content.contents}
          moveGoals={moveGoals}
        />
      )}
      {writing.length > 0 && <Writing passages={writing} />}
    </>
  );
}

export { GoalContents };
