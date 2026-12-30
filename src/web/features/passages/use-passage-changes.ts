"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type {
  PassageChangeRequest,
  SavedPassageChange,
  TaskChange,
} from "@/domain/features/passages/task.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";

interface ChangeShown {
  readonly show?: (() => void) | undefined;
  /** Says that the change was saved, beside an Undo button if it can be undone. */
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

type NoticeOf = (
  message: string,
  saved: Pick<SavedPassageChange, "historyRequest">,
) => ActionNotice;

interface PassageChangeAction extends Omit<PassageChanges, "runOn"> {
  readonly run: (request: PassageChangeRequest, shown?: ChangeShown) => Promise<boolean>;
  /** Adds an Undo button to the message, if the change can be undone. */
  readonly noticeOf: NoticeOf;
}

function usePassageChangeAction(): PassageChangeAction {
  const t = useTranslations();
  const { run: send, busy } = useAction(t("passages.changeFailed"));
  const undone: string = t("passages.undoneChange");
  const noticeOf = useCallback<NoticeOf>(
    function noticeOfChange(message, { historyRequest }) {
      if (historyRequest === undefined) {
        return { message };
      }
      return {
        message,
        undo: (): Promise<boolean> =>
          send(() => changeTaskAction(historyRequest), {
            notice: (saved: SavedPassageChange): ActionNotice => noticeOfChange(undone, saved),
          }),
      };
    },
    [send, undone],
  );
  const run = useCallback<PassageChangeAction["run"]>(
    (request, { show, status, formProblem } = {}) =>
      send(() => changeTaskAction(request), {
        show,
        onProblem:
          formProblem &&
          (({ text }: ShownProblem): void => {
            formProblem(text);
          }),
        notice: (saved: SavedPassageChange): ActionNotice | undefined =>
          status === undefined ? undefined : noticeOf(status, saved),
      }),
    [noticeOf, send],
  );
  return { run, busy, noticeOf };
}

function runIn(grimoireId: GrimoireId, run: PassageChangeAction["run"]): PassageChanges["runOn"] {
  return (passageId: Passage["id"], change: TaskChange, shown?: ChangeShown): Promise<boolean> =>
    run({ grimoireId, passageId, change }, shown);
}

function usePassageChanges(grimoireId: GrimoireId): PassageChanges {
  const { run, busy } = usePassageChangeAction();
  const runOn = useMemo(() => runIn(grimoireId, run), [grimoireId, run]);
  return { busy, runOn };
}

export type { PassageChangeAction, PassageChanges };
export { runIn, usePassageChangeAction, usePassageChanges };
