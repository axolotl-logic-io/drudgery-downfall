import { eq } from "drizzle-orm";
import type { SkirmishPin } from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { SKIRMISH_PAGE, widgetPins } from "@/server/features/pins/widget-pins.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { keepOwnRead } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

async function readSkirmishPins(user: UserId): Promise<readonly SkirmishPin[]> {
  "use cache";
  keepOwnRead(user, SKIRMISH_PAGE.read);
  return await withAppErrors(
    "readSkirmishPins",
    async () => {
      const [row] = await getDb()
        .select({ pins: users.skirmishPins })
        .from(users)
        .where(eq(users.id, user));
      return widgetPins(SKIRMISH_PAGE, row?.pins);
    },
    user,
  );
}

export { readSkirmishPins };
