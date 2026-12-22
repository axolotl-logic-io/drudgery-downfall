"use client";

import { useCallback } from "react";
import { changeTaskAction } from "@/actions/passages/task-actions.ts";
import {
  type Feedback,
  type Outcome,
  useGrimoireAction,
} from "@/client/hooks/use-grimoire-action.ts";
import { useNotification } from "@/client/hooks/use-notification.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type {
  PassageChangeRequest,
  TaskChange,
} from "@/shared/domain/passages/task.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";

// The list a change is in.
type ListOf = Pick<Passage, "id" | "type">;

// What a change shows the moment it runs: its change to the page, and the
// status that says what it saved.
interface ChangeShown {
  readonly show?: () => void;
  readonly status?: string | undefined;
  // The submitting form shows its own pending status and refusal.
  readonly formProblem?: (problem: string) => void;
}

// Changes to the quest's list items, with feedback and the available Undo
// or Redo action.
interface PassageChanges {
  // Runs a change, showing shown's change to the page and its status at
  // once: shown's status, or the change's own.
  readonly runOn: (
    list: ListOf,
    change: TaskChange,
    shown?: ChangeShown,
  ) => Promise<boolean>;
  readonly busy: boolean;
}

interface PassageChangeAction extends Omit<PassageChanges, "runOn"> {
  readonly run: (
    request: PassageChangeRequest,
    outcome?: Outcome,
  ) => Promise<boolean>;
}

type SavedPassageChange = Extract<
  Awaited<ReturnType<typeof changeTaskAction>>,
  { readonly kind: "saved" }
>;

function usePassageChangeAction(): PassageChangeAction {
  const show = useNotification();
  const { run: save, busy } = useGrimoireAction(changeTaskAction);
  const run = useCallback(
    function runWithNotification(
      request: PassageChangeRequest,
      outcome?: Outcome,
    ): Promise<boolean> {
      return save(request, {
        ...outcome,
        report: ({
          status,
          problem,
          saved,
        }: Feedback<SavedPassageChange>): void => {
          const history = saved?.historyRequest;
          if (history === undefined) {
            show(problem ?? status, { error: problem !== undefined });
            return;
          }
          const { kind } = history.change;
          let savedStatus: string = PASSAGES_COPY.undoneChange;
          if (kind === "redo") {
            savedStatus = PASSAGES_COPY.redoneChange;
          }
          show(status ?? PASSAGES_COPY.savedChange, {
            action: {
              label: PASSAGES_COPY[kind],
              run: (): Promise<boolean> =>
                runWithNotification(history, { savedStatus }),
            },
          });
        },
      });
    },
    [save, show],
  );
  return { run, busy };
}

function usePassageChanges(questId: GrimoireId): PassageChanges {
  const { run, ...feedback } = usePassageChangeAction();
  const runOn = useCallback(
    (
      list: ListOf,
      change: TaskChange,
      {
        show,
        status = PASSAGES_COPY.changed(change),
        formProblem,
      }: ChangeShown = {},
    ): Promise<boolean> =>
      run(
        { questId, listId: list.id, change },
        { savedStatus: status, formProblem, show },
      ),
    [questId, run],
  );
  return { ...feedback, runOn };
}

export type { PassageChangeAction, PassageChanges };
export { usePassageChangeAction, usePassageChanges };
