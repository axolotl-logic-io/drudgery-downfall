import {
  startTransition,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { useNotification } from "@/components/ui/use-notification.ts";
import { usePanelLocation } from "@/components/use-panel-location.ts";
import { updatingMessage } from "@/errors/action-error.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";

interface SavedQuestAction {
  readonly kind: "saved";
  readonly message?: string;
}

type QuestActionResult<Saved extends SavedQuestAction = SavedQuestAction> =
  | Saved
  | { readonly kind: "problem"; readonly text: string };

interface Outcome<Saved extends SavedQuestAction = SavedQuestAction> {
  readonly show?: (() => void) | undefined;
  readonly savedStatus?: string | undefined;
  readonly keep?: (result: Saved) => void;
  readonly refused?: () => void;
  readonly formProblem?: ((problem: string) => void) | undefined;
  readonly report?: (feedback: Feedback<Saved>) => void;
}

interface Visit {
  readonly location: string;
}

interface Feedback<Saved> {
  readonly status?: string | undefined;
  readonly problem?: string | undefined;
  readonly saved?: Saved;
}

interface QuestAction<Request, Saved extends SavedQuestAction> {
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

async function send<Request, Saved extends SavedQuestAction>(
  action: (request: Request) => Promise<QuestActionResult<Saved>>,
  request: Request,
  failed: string,
): Promise<QuestActionResult<Saved>> {
  try {
    return await action(request);
  } catch (error) {
    return { kind: "problem", text: updatingMessage(error) ?? failed };
  }
}

// Feedback and local effects belong to the visit that submitted the edit.
// The promise reports the server outcome even after that visit ends.
function useQuestAction<
  Request,
  Saved extends SavedQuestAction = SavedQuestAction,
>(
  action: (request: Request) => Promise<QuestActionResult<Saved>>,
  failed: string = LISTS_COPY.saveFailed,
): QuestAction<Request, Saved> {
  const location = usePanelLocation();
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

  const clearProblem = useCallback((): void => {
    setState((current) => ({
      ...current,
      problem: undefined,
    }));
  }, []);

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
          const result = await send(action, request, failed);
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
              let next: Feedback<Saved> = {};
              if (result.kind === "saved") {
                next = {
                  status: result.message ?? outcome.savedStatus,
                  saved: result,
                };
                outcome.keep?.(result);
              } else {
                if (outcome.formProblem === undefined) {
                  next = { problem: result.text };
                }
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
          }
          resolve(result.kind === "saved");
        });
      }),
    [action, failed, visit],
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

function useQuestActionNotification(): NonNullable<Outcome["report"]> {
  const show = useNotification();
  return useCallback(
    ({ status, problem }): void => {
      show(problem ?? status, { error: problem !== undefined });
    },
    [show],
  );
}

export type { Feedback, Outcome, QuestActionResult, SavedQuestAction };
export { useQuestAction, useQuestActionNotification };
