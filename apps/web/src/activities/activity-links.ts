import { and, eq, type SQL } from "drizzle-orm";
import { passageOpenTo } from "@/accounts/owner-scope.ts";
import { quests } from "@/db/tables/grimoires.ts";
import { passages } from "@/db/tables/passages.ts";
import type { UserId } from "@/ids.ts";

function activeTaskPassage(user: UserId): SQL | undefined {
  return and(
    passageOpenTo(user),
    eq(quests.status, "active"),
    eq(passages.type, "task"),
  );
}

export { activeTaskPassage };
