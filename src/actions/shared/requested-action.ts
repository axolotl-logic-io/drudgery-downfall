import { z } from "zod";
import type {
  ActionName,
  ActionReason,
} from "@/domain/features/analytics/usage-event.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import type {
  ActionPlace,
  ActionRecord,
} from "@/server/features/analytics/record-action.ts";

const OPTIONAL_PASSAGE = PASSAGE_ID.optional().catch(undefined);

const PLACE = z.object({
  grimoireId: GRIMOIRE_ID.optional().catch(undefined),
  passageId: OPTIONAL_PASSAGE,
  essayId: OPTIONAL_PASSAGE,
});

const CHANGE = z.object({ change: z.object({ kind: z.string() }) });

// Reads only the IDs, so a request that is refused for another part of it
// still says which place it was for.
function requestedPlace(request: unknown): ActionPlace {
  const { grimoireId, passageId, essayId } =
    PLACE.safeParse(request).data ?? {};
  return { grimoireId, passageId: passageId ?? essayId };
}

function requestedAction<Kind extends string>(
  request: unknown,
  names: Readonly<Record<Kind, ActionName>>,
  otherwise: NoInfer<ActionName>,
): ActionName {
  const kind = CHANGE.safeParse(request).data?.change.kind ?? "";
  return (
    new Map<string, ActionName>(Object.entries(names)).get(kind) ?? otherwise
  );
}

// Some actions refuse their input without checking who is signed in. Reading
// the session here must not change that answer.
async function recordRefusedInput(
  record: ActionRecord,
  reason: ActionReason,
): Promise<void> {
  record.refused(reason);
  try {
    const user = await currentUser();
    if (user !== undefined) {
      record.by(user.id);
    }
  } catch {
    // The refusal still stands. It counts as one from a signed-out visitor.
  }
}

function nameReason(problem: string | undefined): ActionReason {
  return problem === "missing" ? "needs-name" : "invalid-text";
}

export { nameReason, recordRefusedInput, requestedAction, requestedPlace };
