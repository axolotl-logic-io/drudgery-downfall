import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type {
  ActionProblem,
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import { answer } from "@/hooks/shared/answer.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";

interface Outcome<Saved extends SavedAction = SavedAction> {
  readonly show?: (() => void) | undefined;
  readonly savedStatus?: string | undefined;
  readonly keep?: (result: Saved) => void;
  readonly refused?: (() => void) | undefined;
  readonly formProblem?: ((problem: string) => void) | undefined;
  readonly report?: (feedback: Feedback<Saved>) => void;
  // Reports a saved change even after the visit ends, for Undo in a
  // notification that outlasts the control that made the change.
  readonly reportsLate?: boolean;
}

interface Visit {
  readonly location: string;
}

interface Feedback<Saved> {
  readonly status?: string | undefined;
  readonly problem?: string | undefined;
  readonly saved?: Saved;
}

interface GrimoireAction<Request, Saved extends SavedAction> {
  readonly visit: Visit;
  readonly busy: boolean;
  readonly problem: string | undefined;
  readonly clearProblem: () => void;
  readonly start: (request: Request, outcome?: Outcome<Saved>) => void;
  readonly run: (
    request: Request,
    outcome?: Outcome<Saved>,
  ) => Promise<boolean>;
}

interface EditState {
  readonly visit: Visit;
  readonly pending: number;
  readonly problem?: string | undefined;
}

function answered<Saved extends SavedAction>(
  result: Saved | Required<ActionProblem>,
  { savedStatus, formProblem }: Outcome<Saved>,
): Feedback<Saved> {
  if (result.kind === "saved") {
    return { status: result.message ?? savedStatus, saved: result };
  }
  if (formProblem === undefined) {
    return { problem: result.text };
  }
  return {};
}

// Feedback and local effects belong to the visit that submitted the edit. After
// that visit ends, a notification shows the problem of an edit that failed. The
// promise reports the server outcome even after that visit ends.
function useGrimoireAction<Request, Saved extends SavedAction = SavedAction>(
  action: (request: Request) => Promise<ActionResult<Saved>>,
  failed: string = PASSAGES_COPY.saveFailed,
): GrimoireAction<Request, Saved> {
  const location = usePanelLocation();
  const notify = useNotification();
  const [state, setState] = useState<EditState>(() => ({
    visit: { location },
    pending: 0,
  }));
  const { visit, pending, problem } = state;
  if (visit.location !== location) {
    setState({ visit: { location }, pending: 0, problem: undefined });
  }

  const activeRef = useRef<{ readonly visit: Visit } | undefined>(undefined);
  useLayoutEffect(() => {
    activeRef.current = { visit };
    return (): void => {
      activeRef.current = undefined;
      // Next can hide an Activity and restore it at the same URL.
      setState((current) => {
        if (current.visit !== visit) {
          return current;
        }
        return {
          visit: { location: visit.location },
          pending: 0,
        };
      });
    };
  }, [visit]);

  function clearProblem(): void {
    setState((current) => ({
      ...current,
      problem: undefined,
    }));
  }

  const run = useCallback(
    (request: Request, outcome: Outcome<Saved> = {}): Promise<boolean> =>
      new Promise((resolve) => {
        const activeVisit = activeRef.current;
        setState((current) => ({
          ...current,
          pending: current.pending + 1,
          problem: undefined,
        }));
        startTransition(async () => {
          outcome.show?.();
          const result = await answer(
            () => action(request),
            failed,
            () => {
              resolve(false);
            },
          );
          if (
            activeVisit?.visit === visit &&
            activeRef.current === activeVisit
          ) {
            // Enable the control before a closing dialog restores focus.
            setState((current) => {
              if (current.visit !== visit) {
                return current;
              }
              return { ...current, pending: current.pending - 1 };
            });
            startTransition(() => {
              const next = answered(result, outcome);
              if (result.kind === "saved") {
                outcome.keep?.(result);
              } else {
                outcome.refused?.();
                outcome.formProblem?.(result.text);
              }
              outcome.report?.(next);
              setState((current) => {
                if (current.visit !== visit) {
                  return current;
                }
                return { ...current, problem: next.problem };
              });
            });
          } else if (result.kind === "problem") {
            notify(result.text, { error: true });
          } else if (outcome.reportsLate === true) {
            outcome.report?.(answered(result, outcome));
          }
          resolve(result.kind === "saved");
        });
      }),
    [action, failed, notify, visit],
  );
  const start = useCallback(
    (request: Request, outcome?: Outcome<Saved>): void => {
      reportAsyncEventFailure(run(request, outcome));
    },
    [run],
  );
  return {
    visit,
    busy: pending > 0,
    problem,
    clearProblem,
    run,
    start,
  };
}

function useGrimoireActionNotification(): NonNullable<Outcome["report"]> {
  const show = useNotification();
  return useCallback(
    ({ status, problem }): void => {
      show(problem ?? status, { error: problem !== undefined });
    },
    [show],
  );
}

export type { Feedback, Outcome };
export { useGrimoireAction, useGrimoireActionNotification };
