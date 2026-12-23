"use client";

import { useCallback } from "react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type {
  PassageChangeRequest,
  SavedPassageChange,
  TaskChange,
} from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import {
  type Feedback,
  type Outcome,
  useGrimoireAction,
} from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

// The passage a change is in.
type PassageOf = Pick<Passage, "id" | "type">;

// What a change shows the moment it runs: its change to the page, and the
// status that says what it saved.
interface ChangeShown {
  readonly show?: () => void;
  readonly status?: string | undefined;
  // The submitting form shows its own pending status and refusal.
  readonly formProblem?: (problem: string) => void;
}

// Changes to the grimoire's tasks, with feedback and the available Undo or Redo
// action.
interface PassageChanges {
  // Runs a change, showing shown's change to the page and its status at
  // once: shown's status, or the change's own.
  readonly runOn: (
    passage: PassageOf,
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
  // Shows what an action saved, with Undo or Redo when it can be reversed.
  readonly report: (feedback: Feedback<SavedPassageChange>) => void;
}

// A task change's action, with its report, which any other action that
// saves a task change can use too.
function usePassageChangeAction(): PassageChangeAction {
  const show = useNotification();
  const { run: save, busy } = useGrimoireAction(changeTaskAction);
  const report = useCallback(
    function reportChange({
      status,
      problem,
      saved,
    }: Feedback<SavedPassageChange>): void {
      const history = saved?.historyRequest;
      if (history === undefined) {
        show(problem ?? status, { error: problem !== undefined });
        return;
      }
      const { kind } = history.change;
      const savedStatus: string =
        kind === "redo"
          ? PASSAGES_COPY.redoneChange
          : PASSAGES_COPY.undoneChange;
      show(status ?? PASSAGES_COPY.savedChange, {
        action: {
          label: PASSAGES_COPY[kind],
          run: (): Promise<boolean> =>
            save(history, {
              savedStatus,
              report: reportChange,
              reportsLate: true,
            }),
        },
      });
    },
    [save, show],
  );
  const run = useCallback(
    (request: PassageChangeRequest, outcome?: Outcome): Promise<boolean> =>
      save(request, { ...outcome, report }),
    [report, save],
  );
  return { run, busy, report };
}

function usePassageChanges(grimoireId: GrimoireId): PassageChanges {
  const { run, busy } = usePassageChangeAction();
  const runOn = useCallback(
    (
      passage: PassageOf,
      change: TaskChange,
      {
        show,
        status = PASSAGES_COPY.changed(change),
        formProblem,
      }: ChangeShown = {},
    ): Promise<boolean> =>
      run(
        { grimoireId, passageId: passage.id, change },
        { savedStatus: status, formProblem, show },
      ),
    [grimoireId, run],
  );
  return { busy, runOn };
}

export type { PassageChangeAction, PassageChanges };
export { usePassageChangeAction, usePassageChanges };
