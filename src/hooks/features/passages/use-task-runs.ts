"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useOptimistic } from "react";
import { changeStatus } from "@/components/features/passages/change-status.ts";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import { withCheck } from "@/components/features/passages/with-check.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  TASK_CHANGE,
  type Task,
  type TaskChange,
} from "@/domain/features/passages/task.ts";
import { useKeptFocus } from "@/hooks/features/passages/use-kept-focus.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

interface TaskRuns {
  readonly tasks: readonly Task[];
  readonly run: (change: TaskChange, refuse?: Refuse) => Promise<boolean>;
  readonly place: (id: string, before: string | undefined) => Promise<boolean>;
  readonly transfer: (
    id: string,
    to: string,
    before: string | undefined,
  ) => Promise<boolean>;
}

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
  readonly fallback: RefObject<HTMLElement | null>;
}): TaskRuns {
  const t = useTranslations();
  const [tasks, showCheck] = useOptimistic(contents, withCheck<Task>);
  const keepFocus = useKeptFocus(() => fallback.current ?? sectionRef.current);
  function didRun(change: TaskChange, refuse?: Refuse): Promise<boolean> {
    keepFocus(change);
    const status = changeStatus(t, change, passage.type);
    if (!isCard || change.kind !== "check") {
      return runOn(passage.id, change, { status, formProblem: refuse });
    }
    return runOn(passage.id, change, {
      status,
      show: (): void => {
        showCheck(change);
      },
    });
  }
  function didRunParsed(request: unknown): Promise<boolean> {
    const change = TASK_CHANGE.safeParse(request).data;
    if (change === undefined) {
      return Promise.resolve(false);
    }
    return didRun(change);
  }
  return {
    tasks,
    run: didRun,
    place: (id: string, before: string | undefined): Promise<boolean> =>
      didRunParsed({ kind: "place", id, before }),
    transfer: (
      id: string,
      to: string,
      before: string | undefined,
    ): Promise<boolean> =>
      didRunParsed({ kind: "move", id, destination: to, before }),
  };
}

export type { TaskRuns };
export { useTaskRuns };
