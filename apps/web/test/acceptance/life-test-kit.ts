// The user's own Life, as Quests lists it, for the acceptance tests that
// start in it.

import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { listGrimoires } from "../support/grimoires/grimoire-list-test-kit.ts";
import { requireTestCondition } from "../support/test-condition.ts";

// The user's own Life, which signing in or ensureLife has made: not one
// they joined.
async function ownLife(user: UserId): Promise<Grimoire> {
  const life = (await listGrimoires(user)).find(
    (quest) => quest.life && quest.sharing.kind !== "joined",
  );
  requireTestCondition(life !== undefined, "The user has no Life");
  return life;
}

export { ownLife };
