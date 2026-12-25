"use client";

import { type RefObject, useCallback, useOptimistic } from "react";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import { withCheck } from "@/components/features/passages/with-check.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  TASK_CHANGE,
  type Task,
  type TaskChange,
} from "@/domain/features/passages/task.ts";
import { useKeptFocus } from "@/hooks/features/passages/use-kept-focus.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

interface TaskRuns {
  // The passage's tasks, with a check shown before the server saves it.
  readonly tasks: readonly Task[];
  // Runs a change. A form that shows its own refusal takes it with refuse.
  readonly run: (change: TaskChange, refuse?: Refuse) => Promise<boolean>;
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
// once. Focus stays in the list when a checked or removed task leaves it.
function useTaskRuns({
  passage,
  contents,
  runOn,
  isCard,
  sectionRef,
  fallback,
}: {
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly runOn: PassageChanges["runOn"];
  readonly isCard: boolean;
  readonly sectionRef: RefObject<HTMLElement | null>;
  // The control that adds a task, if the passage shows one.
  readonly fallback: RefObject<HTMLElement | null>;
}): TaskRuns {
  const [tasks, showCheck] = useOptimistic(contents, withCheck<Task>);
  const keepFocus = useKeptFocus(() => fallback.current ?? sectionRef.current);
  const run = useCallback(
    (change: TaskChange, refuse?: Refuse): Promise<boolean> => {
      keepFocus(change);
      const status = PASSAGES_COPY.changed(change, passage.type);
      if (!isCard || change.kind !== "check") {
        return runOn(passage.id, change, { status, formProblem: refuse });
      }
      return runOn(passage.id, change, {
        status,
        show: (): void => {
          showCheck(change);
        },
      });
    },
    [passage.id, passage.type, isCard, runOn, showCheck, keepFocus],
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

export type { TaskRuns };
export { useTaskRuns };
