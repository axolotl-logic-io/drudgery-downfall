import { currentUser } from "@/server/features/accounts/current-user.ts";
import type { ActionRecord } from "@/server/features/analytics/record-action.ts";

const LOOKUP_LIMIT_MS = 3000;

// For an action that doesn't need to know who asked. A failed or slow lookup
// leaves the account out, and never changes the action.
async function recordAsker(record: ActionRecord): Promise<void> {
  const { promise: gaveUp, resolve } = Promise.withResolvers<undefined>();
  const timer = setTimeout(resolve, LOOKUP_LIMIT_MS);
  try {
    const user = await Promise.race([currentUser(), gaveUp]);
    if (user !== undefined) {
      record.by(user.id);
    }
  } catch {
    // The lookup logs its own failure.
  } finally {
    clearTimeout(timer);
  }
}

export { recordAsker };
