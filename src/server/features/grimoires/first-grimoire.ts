import { sql } from "drizzle-orm";
import type { WithSubquery } from "drizzle-orm/subquery";
import type { Translate } from "@/i18n/translate.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

// Reads the new accounts from the statement's signed_up part.
function firstGrimoireParts(
  tx: Transaction,
  t: Translate,
): readonly [WithSubquery, WithSubquery] {
  return [
    tx.$with("first_grimoire", {}).as(sql`
      insert into ${grimoires} (user_id, name)
      select id, ${t("firstGrimoire.name")} from signed_up
      returning id
    `),
    tx.$with("first_passage", {}).as(sql`
      insert into ${passages} (
        grimoire_id, name, type, position, pinned_position
      )
      select id, ${t("firstGrimoire.passage")}, 'task', 0, 0
      from first_grimoire
    `),
  ];
}

export { firstGrimoireParts };
