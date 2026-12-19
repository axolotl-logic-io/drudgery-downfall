import { eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { keepRead } from "@/server/infrastructure/db/read-cache.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { type HomePin, homePins } from "@/shared/domain/home/home-pins.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// The user's pinned Home sections, in order.
async function readHomePins(user: UserId): Promise<readonly HomePin[]> {
  "use cache";
  keepRead(user, []);
  return await withAppErrors("readHomePins", async () => {
    const [row] = await getDb()
      .select({ pins: users.homePins })
      .from(users)
      .where(eq(users.id, user));
    return homePins(row?.pins);
  });
}

export { readHomePins };
