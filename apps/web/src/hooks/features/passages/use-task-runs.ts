"use client";

import { type RefObject, useCallback, useOptimistic } from "react";
import { keepFocus } from "@/components/features/passages/keep-focus.ts";
import { withCheck } from "@/components/features/passages/with-check.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  TASK_CHANGE,
  type Task,
  type TaskChange,
} from "@/domain/features/passages/task.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

interface TaskRuns {
  // The passage's tasks, with a check shown before the server saves it.
  readonly tasks: readonly Task[];
  readonly run: (change: TaskChange) => Promise<boolean>;
  // Moves a task just before the task before, or to the passage's end.
  readonly place: (id: string, before: string | undefined) => Promise<boolean>;
  // Moves a task dragged here to another pinned passage, just before the
  // task before there, or to its end.
  readonly transfer: (
    id: string,
    to: string,
    before: string | undefined,
  ) => Promise<boolean>;
}

// The changes a passage's rows make to its tasks. A card shows a check at
// once, and keeps focus in the card when the checked task leaves it.
function useTaskRuns({
  passage,
  contents,
  runOn,
  isCard,
  sectionRef,
  addRef,
}: {
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly runOn: PassageChanges["runOn"];
  readonly isCard: boolean;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly addRef: RefObject<HTMLButtonElement | null>;
}): TaskRuns {
  const [tasks, showCheck] = useOptimistic(contents, withCheck<Task>);
  const run = useCallback(
    (change: TaskChange): Promise<boolean> => {
      if (!isCard || change.kind !== "check") {
        return runOn(passage, change);
      }
      // A one-off task leaves the pinned passage when checked off, and a
      // recurring task stays, checked, until its next period.
      const leaving = tasks.find(({ id }) => id === change.id);
      if (leaving?.recurring !== true) {
        keepFocus(sectionRef.current, addRef.current ?? sectionRef.current);
      }
      return runOn(passage, change, {
        show: (): void => {
          showCheck(change);
        },
      });
    },
    [tasks, passage, isCard, runOn, showCheck, sectionRef, addRef],
  );
  // A dragged row's ids are read from the page, so they are checked here.
  const runParsed = useCallback(
    (request: unknown): Promise<boolean> => {
      const change = TASK_CHANGE.safeParse(request).data;
      if (change === undefined) {
        return Promise.resolve(false);
      }
      return run(change);
    },
    [run],
  );
  const place = useCallback(
    (id: string, before: string | undefined): Promise<boolean> =>
      runParsed({ kind: "place", id, before }),
    [runParsed],
  );
  const transfer = useCallback(
    (id: string, to: string, before: string | undefined): Promise<boolean> =>
      runParsed({ kind: "move", id, destination: to, before }),
    [runParsed],
  );
  return { tasks, run, place, transfer };
}

export { useTaskRuns };
