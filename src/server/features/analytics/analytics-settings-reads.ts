import { eq } from "drizzle-orm";
import { cacheLife } from "next/cache";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tagUserRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface AnalyticsSettings {
  readonly isAnalyticsOn: boolean;
  readonly isAdmin: boolean;
}

const NO_ACCOUNT: AnalyticsSettings = { isAnalyticsOn: false, isAdmin: false };

// An export asks this, because a command outside the site changes who is an
// admin, and that must count at once.
async function readAnalyticsSettingsNow(
  user: UserId,
): Promise<AnalyticsSettings> {
  const [settings = NO_ACCOUNT] = await withAppErrors(
    "readAnalyticsSettings",
    () =>
      getDb()
        .select({ isAnalyticsOn: users.isAnalyticsOn, isAdmin: users.isAdmin })
        .from(users)
        .where(eq(users.id, user)),
  );
  return settings;
}

// Only the browser keeps a private read, so the next page load asks again.
async function readAnalyticsSettings(user: UserId): Promise<AnalyticsSettings> {
  "use cache: private";
  cacheLife("default");
  tagUserRead(user);
  return await readAnalyticsSettingsNow(user);
}

export type { AnalyticsSettings };
export { readAnalyticsSettings, readAnalyticsSettingsNow };
