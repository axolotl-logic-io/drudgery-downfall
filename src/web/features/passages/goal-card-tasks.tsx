"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import type { Label } from "@/domain/features/passages/label.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
import { CompactTaskRow } from "@/web/features/passages/compact-task-row.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import type { PassageData } from "@/web/features/passages/passage-view.ts";
import { TaskDialog } from "@/web/features/passages/task-dialog.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/web/features/tallies/use-tally-cards.ts";

function GoalCardTasks({
  goalId,
  passage,
  contents,
  tallies,
  labels,
  label,
  heading = false,
  className,
}: Omit<PassageData, "moveGoals"> & {
  readonly labels: readonly Label[];
  readonly label: string;
  readonly heading?: boolean;
  readonly className?: string;
}): JSX.Element {
  const t = useTranslations();
  const name = passageName(t, passage);
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [isAdding, setIsAdding] = useState(false);
  const { runOn, busy } = usePassageChanges(goalId);
  const tallyCardOf = useTallyCards(goalId, tallies, busy);
  const { tasks, run } = useTaskRuns({
    passage,
    contents,
    runOn,
    isCard: true,
    sectionRef,
    fallback: addRef,
  });
  const shown = shownTasks(passage, tasks);
  return (
    <>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label={label}
        className={mergeClasses("min-w-0 px-3 pt-1 pb-2", className)}
      >
        {heading === true && (
          <Heading as="h4" className="goal-card-passage-heading" size="group">
            {name}
            {passage.type !== "tally" && (
              <>
                {t("goalsPage.separator")}
                {t(`${itemWords(passage.type)}.passageSize`, {
                  count: shown.length,
                })}
              </>
            )}
          </Heading>
        )}
        <ul className="min-w-0" aria-label={name}>
          {shown.map((task) => (
            <CompactTaskRow
              key={task.id}
              task={task}
              passage={passage}
              href={goalPath(goalId, task.id)}
              showNumber={!heading}
              busy={busy}
              card={tallyCardOf(task)}
              onSave={run}
            />
          ))}
        </ul>
        <div className="border-t border-line-row first:border-t-0">
          <Button
            ref={addRef}
            variant="link"
            icon="plus"
            size="sm"
            aria-haspopup="dialog"
            onClick={(): void => {
              setIsAdding(true);
            }}
          >
            {t("goalsPage.addTo", { name })}
          </Button>
        </div>
      </section>
      {isAdding === true && (
        <TaskDialog
          passage={passage}
          contents={contents}
          labels={labels}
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

export { GoalCardTasks };
