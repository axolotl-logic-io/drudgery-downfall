// The quests open to a user, as Quests reads them, for the server and
// acceptance tests that check which quests someone has.

import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { UserId } from "@/domain/ids.ts";
import { readGrimoireEntries } from "@/server/db/features/grimoires/grimoire-index-reads.ts";

// The user's own quests and those they are a member of, newest first.
async function listGrimoires(user: UserId): Promise<Grimoire[]> {
  const entries = await readGrimoireEntries(user);
  return entries
    .map(({ quest }) => quest)
    .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export { listGrimoires };
