import { eq } from "drizzle-orm";
import type { HomePin } from "@/domain/home/home-pins.ts";
import type { UserId } from "@/domain/ids.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { keepOwnRead } from "@/server/db/shared/read-cache.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { homePins } from "@/shared/rules/home/home-pins.ts";

// The user's pinned Home widgets, in order.
async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  "use cache";
  keepOwnRead(user, "home-pins");
  return await withAppErrors("readHomePins", async () => {
    const [row] = await getDb()
      .select({ pins: users.homePins })
      .from(users)
      .where(eq(users.id, user));
    return homePins(row?.pins);
  });
}

export { readHomePins };
