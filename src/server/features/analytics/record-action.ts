import { unstable_rethrow } from "next/navigation";
import type {
  ActionName,
  ActionOutcome,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveAction } from "@/server/features/analytics/action-event-writes.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { AppError, namedAppErrorCase } from "@/shared/app-error.ts";
import { systemNow } from "@/shared/clock.ts";

interface ActionPlace {
  readonly grimoireId?: GrimoireId | undefined;
  readonly passageId?: PassageId | undefined;
  /** Finds the passage, for an action that knows only the task. */
  readonly taskId?: TaskId | undefined;
}

interface ActionRecord {
  /** Names the account. Without it, only a signed-out total goes up. */
  readonly by: (user: UserId) => void;
  /** Names the account once the lookup ends, which the action can't wait for. */
  readonly byLookup: (lookup: Promise<UserId | undefined>) => void;
  /** Says which grimoire and passage the action was for. */
  readonly at: (place: ActionPlace) => void;
  /** Changes the name, when the request decides which action this is. */
  readonly named: (action: ActionName) => void;
  /** Needed before a redirect, and for a result without `kind: "saved"`. */
  readonly saved: () => void;
  /** Says why the site refused. */
  readonly refused: (reason: ActionReason) => void;
  /** Counts repeats, such as autosaves, in one row a day. */
  readonly combine: () => void;
}

interface ActionFacts {
  action: ActionName;
  user?: UserId | undefined;
  lookup?: Promise<UserId | undefined>;
  place: ActionPlace;
  outcome?: ActionOutcome;
  reason?: ActionReason | undefined;
  isCombined: boolean;
}

function recordOf(facts: ActionFacts): ActionRecord {
  return {
    by: (user: UserId): void => {
      facts.user = user;
    },
    byLookup: (lookup: Promise<UserId | undefined>): void => {
      facts.lookup = lookup;
    },
    at: (place: ActionPlace): void => {
      facts.place = { ...facts.place, ...place };
    },
    named: (action: ActionName): void => {
      facts.action = action;
    },
    saved: (): void => {
      facts.outcome = "saved";
      facts.reason = undefined;
    },
    refused: (reason: ActionReason): void => {
      facts.outcome = "refused";
      facts.reason = reason;
    },
    combine: (): void => {
      facts.isCombined = true;
    },
  };
}

function isSaved(result: unknown): boolean {
  return (
    typeof result === "object" &&
    result !== null &&
    "kind" in result &&
    result.kind === "saved"
  );
}

function isNextControlFlow(error: unknown): boolean {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

function failureReason(error: unknown): ActionReason {
  if (error instanceof AppError) {
    return error.errorCase;
  }
  if (error instanceof Error && "digest" in error) {
    return namedAppErrorCase(error.digest) ?? "unknown";
  }
  return "unknown";
}

function settle(
  facts: ActionFacts,
  outcome: ActionOutcome,
  reason?: ActionReason,
): void {
  facts.outcome = outcome;
  if (reason !== undefined) {
    facts.reason = reason;
  }
}

function settleThrown(facts: ActionFacts, error: unknown): void {
  if (!isNextControlFlow(error)) {
    settle(facts, "failed", failureReason(error));
  } else if (facts.outcome === undefined) {
    // requireUser redirects someone who isn't signed in.
    settle(
      facts,
      "refused",
      facts.user === undefined ? "signed-out" : "unspecified",
    );
  }
}

function settleReturned(facts: ActionFacts, result: unknown): void {
  if (isSaved(result)) {
    settle(facts, "saved");
  } else if (facts.outcome === undefined) {
    settle(facts, "refused", "unspecified");
  }
}

const LOOKUP_LIMIT_MS = 3000;

// A failed or slow lookup leaves the account out.
async function lookedUp(
  lookup: Promise<UserId | undefined> | undefined,
): Promise<UserId | undefined> {
  const { promise: gaveUp, resolve } = Promise.withResolvers<undefined>();
  const timer = setTimeout(resolve, LOOKUP_LIMIT_MS);
  try {
    return await Promise.race([lookup, gaveUp]);
  } catch {
    // The lookup logs its own failure.
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

// Actions call this through recordedAction or inside refuseAppError, which turn
// some thrown errors into results. The row is saved after the response, and can
// never change the result.
async function recordAction<Result>(
  action: ActionName,
  run: (record: ActionRecord) => Promise<Result>,
): Promise<Result> {
  const at = systemNow();
  const started = performance.now();
  const facts: ActionFacts = { action, place: {}, isCombined: false };
  try {
    const result = await run(recordOf(facts));
    settleReturned(facts, result);
    return result;
  } catch (error) {
    settleThrown(facts, error);
    throw error;
  } finally {
    const durationMs = Math.round(performance.now() - started);
    const { outcome = "failed", lookup, ...rest } = facts;
    saveLater(async () => {
      const user = facts.user ?? (await lookedUp(lookup));
      await saveAction({ ...rest, user, outcome, at, durationMs });
    });
  }
}

export type { ActionPlace, ActionRecord };
export { recordAction };
