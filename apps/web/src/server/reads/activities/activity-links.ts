import { and, eq, type SQL } from "drizzle-orm";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import type { UserId } from "@/shared/domain/ids.ts";

function activeTaskPassage(user: UserId): SQL | undefined {
  return and(
    passageOpenTo(user),
    eq(quests.status, "active"),
    eq(passages.type, "task"),
  );
}

export { activeTaskPassage };
