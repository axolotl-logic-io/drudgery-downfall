import type { UserId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import type { ActionRecord } from "@/server/features/analytics/record-action.ts";

async function askerId(): Promise<UserId | undefined> {
  try {
    return (await currentUser())?.id;
  } catch {
    // The lookup logs its own failure.
    return undefined;
  }
}

// For an action that doesn't need to know who asked. The lookup starts now,
// and the answer doesn't wait for it.
function recordAsker(record: ActionRecord): void {
  record.byLookup(askerId());
}

export { recordAsker };
