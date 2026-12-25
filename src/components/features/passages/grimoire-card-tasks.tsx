"use client";

import { type JSX, type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Heading } from "@/components/base/typography.tsx";
import { CompactTaskRow } from "@/components/features/passages/compact-task-row.tsx";
import {
  shownCount,
  shownTasks,
} from "@/components/features/passages/passage-filters.ts";
import type {
  PassageData,
  PassageDialog,
} from "@/components/features/passages/passage-view.ts";
import { returnFocus } from "@/components/features/passages/return-focus.ts";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { usePassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/hooks/features/tallies/use-tally-cards.ts";

// A passage's tasks on its grimoire's card on Grimoires: a short line for
// each, which checks off, counts and edits it.
function GrimoireCardTasks({
  grimoireId,
  passage,
  contents,
  tallies,
  label,
  heading = false,
  className,
  footer,
}: Omit<PassageData, "moveGrimoires"> & {
  // The section's name, which tells it from another grimoire's passage of
  // the same name on the page.
  readonly label: string;
  readonly heading?: boolean;
  readonly className?: string;
  readonly footer?: ReactNode;
}): JSX.Element {
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<PassageDialog | undefined>();
  const { runOn, busy } = usePassageChanges(grimoireId);
  const tallyCardOf = useTallyCards(grimoireId, tallies, busy);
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
          <Heading
            as="h4"
            className="grimoire-card-passage-heading"
            size="group"
          >
            {passage.name}
            {passage.type === "task" && (
              <>
                {GRIMOIRES_PAGE_COPY.separator}
                {GRIMOIRE_OVERVIEW_COPY.passageSize(
                  passage.type,
                  shownCount(passage, shown),
                )}
              </>
            )}
          </Heading>
        )}
        <ul className="min-w-0" aria-label={passage.name}>
          {shown.map((task) => (
            <CompactTaskRow
              key={task.id}
              task={task}
              hasCheckbox={passage.type === "task"}
              showNumber={!heading}
              busy={busy}
              card={tallyCardOf(task)}
              onSave={run}
              onEdit={(opener: HTMLElement): void => {
                setDialog({ kind: "edit", task, opener });
              }}
            />
          ))}
        </ul>
      </section>
      {footer !== undefined && (
        <div className="order-last col-span-full flex flex-wrap items-center justify-between gap-x-2 border-t border-line-row px-3 text-xs text-muted">
          <Button
            ref={addRef}
            variant="link"
            icon="plus"
            size="sm"
            aria-haspopup="dialog"
            onClick={(): void => {
              setDialog({ kind: "add" });
            }}
          >
            {GRIMOIRES_PAGE_COPY.addTo(passage.name)}
          </Button>
          {footer}
        </div>
      )}
      {dialog !== undefined && (
        <TaskDialog
          task={dialog.task}
          passage={passage}
          contents={contents}
          onSave={runOn}
          finalFocus={(): false => {
            returnFocus(dialog.opener, addRef);
            return false;
          }}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}

export { GrimoireCardTasks };
