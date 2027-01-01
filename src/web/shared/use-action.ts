import { useTranslations } from "next-intl";
import {
  type ReactNode,
  type RefObject,
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useTransition,
} from "react";
import type { ActionResult, SavedAction, ShownProblem } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { answer } from "@/web/shared/answer.ts";
import { useActionStart, useNotification } from "@/web/shared/use-notification.ts";

interface ActionNotice {
  readonly message: ReactNode;
  /** Moves focus to the notification, when the change removed what had focus. */
  readonly focus?: boolean;
  /** Adds an Undo button to the notification. */
  readonly undo?: (() => Promise<boolean>) | undefined;
}

interface ActionOutcome<Saved extends SavedAction = SavedAction> {
  /** Shows the change before the site answers. */
  readonly show?: (() => void) | undefined;
  readonly onSaved?: ((saved: Saved) => void) | undefined;
  /** Takes a problem with one of the hook's `fields`, in place of the hook's own `onProblem`. */
  readonly onProblem?: ((problem: ShownProblem) => void) | undefined;
  /** Says that the change was saved, unless the person has started something newer. */
  readonly notice?: string | ActionNotice | ((saved: Saved) => string | ActionNotice | undefined);
}

type Send<Saved extends SavedAction> = () => Promise<ActionResult<Saved>>;

interface UseAction {
  readonly busy: boolean;
  /** Sends the action, and answers whether it saved. */
  readonly run: <Saved extends SavedAction>(
    send: Send<Saved>,
    outcome?: ActionOutcome<Saved>,
  ) => Promise<boolean>;
  /** Does the same for an event handler that has nothing more to do afterwards. */
  readonly start: <Saved extends SavedAction>(
    send: Send<Saved>,
    outcome?: ActionOutcome<Saved>,
  ) => void;
  /** Closes the notification that this hook opened. `useNotification` closes only its own. */
  readonly clearNotice: () => void;
}

// Next.js can keep a page that someone left, and show it again later. Each
// showing counts as a new visit.
function useVisit(): RefObject<object | undefined> {
  const visitRef = useRef<object>(undefined);
  useLayoutEffect(() => {
    visitRef.current = {};
    return (): void => {
      visitRef.current = undefined;
    };
  }, []);
  return visitRef;
}

function noticeOf<Saved extends SavedAction>(
  notice: ActionOutcome<Saved>["notice"],
  saved: Saved,
): ActionNotice | undefined {
  const shown = typeof notice === "function" ? notice(saved) : notice;
  return typeof shown === "string" ? { message: shown } : shown;
}

interface FieldProblems {
  /** The fields that have a place for their own problem. */
  readonly fields: readonly string[];
  /** Shows a problem beside its field. It gets `undefined` when a new action starts. */
  readonly onProblem: (problem: ShownProblem | undefined) => void;
}

/**
 * Sends Server Actions from a component. `failed` says that an action got no
 * answer. A problem becomes a notification, so that it moves nothing on the
 * page. A problem with one of the `fields` goes to `onProblem` instead, unless
 * the person has left the page.
 */
function useAction(failed: string, { fields, onProblem }: Partial<FieldProblems> = {}): UseAction {
  const t = useTranslations();
  const [busy, startSending] = useTransition();
  const notify = useNotification();
  const startAction = useActionStart();
  const visitRef = useVisit();
  const undoLabel: string = t("passages.undo");
  const run = useCallback<UseAction["run"]>(
    (send, outcome = {}) =>
      new Promise<boolean>((resolve) => {
        const visit = visitRef.current;
        const isNewest = startAction();
        onProblem?.(undefined);
        startSending(async () => {
          outcome.show?.();
          const result = await answer(send, failed, () => {
            resolve(false);
          });
          if (result.kind === "problem") {
            const isAtField = result.field !== undefined && fields?.includes(result.field) === true;
            const tell = outcome.onProblem ?? onProblem;
            if (
              isAtField &&
              tell !== undefined &&
              visit !== undefined &&
              visit === visitRef.current
            ) {
              tell(result);
            } else {
              notify(result.text, { error: true });
            }
            resolve(false);
            return;
          }
          // The transition shows these together with the page's own update.
          startTransition(() => {
            outcome.onSaved?.(result);
            const notice = noticeOf(outcome.notice, result);
            if (notice !== undefined && isNewest()) {
              const { message, undo, focus = false } = notice;
              notify(message, {
                focus,
                ...(undo !== undefined && { action: { label: undoLabel, run: undo } }),
              });
            }
          });
          resolve(true);
        });
      }),
    [failed, fields, notify, onProblem, startAction, undoLabel, visitRef],
  );
  const start = useCallback<UseAction["start"]>(
    (send, outcome) => {
      reportAsyncEventFailure(run(send, outcome));
    },
    [run],
  );
  const clearNotice = useCallback((): void => {
    notify(undefined);
  }, [notify]);
  return { busy, run, start, clearNotice };
}

export type { ActionNotice, ActionOutcome, FieldProblems, Send, UseAction };
export { useAction };
