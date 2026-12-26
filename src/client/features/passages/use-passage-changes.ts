"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  type Feedback,
  type Outcome,
  useGrimoireAction,
} from "@/client/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type {
  PassageChangeRequest,
  SavedPassageChange,
  TaskChange,
} from "@/domain/features/passages/task.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

interface ChangeShown {
  readonly show?: () => void;
  readonly status?: string | undefined;
  readonly formProblem?: ((problem: string) => void) | undefined;
}

interface PassageChanges {
  readonly runOn: (
    passageId: Passage["id"],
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
  readonly report: (feedback: Feedback<SavedPassageChange>) => void;
}

function usePassageChangeAction(): PassageChangeAction {
  const t = useTranslations();
  const show = useNotification();
  const { run: save, busy } = useGrimoireAction(
    changeTaskAction,
    t("passages.changeFailed"),
  );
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
      show(status ?? t("passages.savedChange"), {
        action: {
          label: t("passages.undo"),
          run: (): Promise<boolean> =>
            save(history, {
              savedStatus: t("passages.undoneChange"),
              report: reportChange,
              reportsLate: true,
            }),
        },
      });
    },
    [save, show, t],
  );
  const run = useCallback(
    (request: PassageChangeRequest, outcome?: Outcome): Promise<boolean> =>
      save(request, { ...outcome, report }),
    [report, save],
  );
  return { run, busy, report };
}

function runIn(
  grimoireId: GrimoireId,
  run: PassageChangeAction["run"],
): PassageChanges["runOn"] {
  return (
    passageId: Passage["id"],
    change: TaskChange,
    { show, status, formProblem }: ChangeShown = {},
  ): Promise<boolean> =>
    run(
      { grimoireId, passageId, change },
      { savedStatus: status, formProblem, show },
    );
}

function usePassageChanges(grimoireId: GrimoireId): PassageChanges {
  const { run, busy } = usePassageChangeAction();
  const runOn = useMemo(() => runIn(grimoireId, run), [grimoireId, run]);
  return { busy, runOn };
}

export type { PassageChangeAction, PassageChanges };
export { runIn, usePassageChangeAction, usePassageChanges };
