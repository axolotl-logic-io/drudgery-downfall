import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { expireOwnRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

async function saveIsAnalyticsOn(
  owner: UserId,
  isAnalyticsOn: boolean,
): Promise<void> {
  await withAppErrors("saveIsAnalyticsOn", () =>
    getDb().update(users).set({ isAnalyticsOn }).where(eq(users.id, owner)),
  );
  // Without this, Next wouldn't send the Settings page again.
  expireOwnRead(owner, "user");
}

export { saveIsAnalyticsOn };
