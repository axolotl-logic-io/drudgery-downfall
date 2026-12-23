// Quests, stored in Postgres. A quest is open to its owner and its accepted
// members (src/server/db/shared/owner-scope.ts): every function takes the
// acting user first and changes only quests open to them. An id from outside
// the code, such as a route parameter, is looked up as a string; anything
// malformed, unknown or another user's is not found.

import { and, eq, sql } from "drizzle-orm";
import type { WithSubquery } from "drizzle-orm/subquery";
import {
  GRIMOIRE_TEMPLATES,
  LIFE_STARTING_PASSAGES,
} from "@/data/features/grimoires/grimoire-templates.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireName } from "@/domain/features/grimoires/grimoire-name.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import type { GrimoireTemplateId } from "@/domain/features/grimoires/grimoire-template.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import {
  GRIMOIRE_COLUMNS,
  toGrimoires,
} from "@/server/db/features/grimoires/grimoire-reads.ts";
import {
  nextStartingTaskNumber,
  startingPassageParts,
} from "@/server/db/features/passages/seed-passages.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { hexSha256 } from "@/server/infrastructure/crypto/hexadecimal.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

const UUID_HASH =
  /^(?<first>[\da-f]{8})(?<second>[\da-f]{4}).(?<version>[\da-f]{3}).(?<variant>[\da-f]{3})(?<last>[\da-f]{12}).*$/u;

// Assign the same UUIDv8 to every retry of this owner's submission so
// the primary key prevents a retry from creating another quest.
async function submittedGrimoireId(
  owner: UserId,
  submissionId: string,
): Promise<GrimoireId> {
  const hex = await hexSha256(
    `start-quest:${owner}:${submissionId.toLowerCase()}`,
  );
  return GRIMOIRE_ID.parse(
    hex.replace(
      UUID_HASH,
      "$<first>-$<second>-8$<version>-8$<variant>-$<last>",
    ),
  );
}

// Starts a quest from a template, once per submission. A quest that already
// has the submission's id is left alone, and none is made.
async function startGrimoire(
  owner: UserId,
  name: GrimoireName,
  {
    submissionId,
    templateId,
    startingContext,
  }: {
    readonly submissionId: string;
    readonly templateId: GrimoireTemplateId;
    readonly startingContext?: string;
  },
): Promise<Grimoire | undefined> {
  const template = GRIMOIRE_TEMPLATES.find((each) => each.id === templateId);
  if (template === undefined) {
    return undefined;
  }
  const id = await submittedGrimoireId(owner, submissionId);
  const created = await writeTransaction("startGrimoire", async (tx) => {
    const quest = tx.$with("quest").as(
      tx
        .insert(quests)
        .values({
          id,
          startingContext,
          userId: owner,
          name,
          nextTaskNumber: nextStartingTaskNumber(template.passages),
        })
        .onConflictDoNothing({ target: quests.id })
        .returning(GRIMOIRE_COLUMNS),
    );
    const inserted = await tx
      .with(quest, ...startingPassageParts(tx, "quest", template.passages))
      .select()
      .from(quest);
    // A new quest is its owner's own, with no members yet.
    const [made] = toGrimoires(
      owner,
      inserted.map((row) => ({
        ...row,
        ownerId: owner,
        ownerName: null,
        hasMembers: false,
      })),
    );
    return made;
  });
  if (created !== undefined) {
    expireReads({ accounts: [owner] });
  }
  return created;
}

// The name a new Life starts with.
const LIFE_NAME = "Life";

// The parts of a statement that make the Life, in a part named life, of the
// account in its part named `account`, with its starting lists, unless it has
// one. Inserting Life also creates its personal pin in this transaction.
function lifeParts(tx: Transaction, account: string): WithSubquery[] {
  const accountPart = sql.identifier(account);
  return [
    tx.$with("life", {}).as(sql`
      insert into ${quests} (user_id, name, life, next_task_number)
      select ${accountPart}.id, ${LIFE_NAME}, true,
        ${nextStartingTaskNumber(LIFE_STARTING_PASSAGES)}::integer
      from ${accountPart}
      on conflict (user_id) where life do nothing
      returning id
    `),
    ...startingPassageParts(tx, "life", LIFE_STARTING_PASSAGES),
  ];
}

// Makes the owner's Life with its starting lists unless they have one.
async function ensureLife(owner: UserId): Promise<void> {
  const made = await writeTransaction("ensureLife", async (tx) => {
    const account = tx
      .$with("account", {})
      .as(sql`select ${owner}::uuid as id`);
    const [life] = await tx
      .with(account, ...lifeParts(tx, "account"))
      .select({ id: sql<string>`id` })
      .from(sql`life`);
    return parseGrimoireId(life?.id ?? "");
  });
  if (made !== undefined) {
    expireReads({ accounts: [owner], quests: [made] });
  }
}

// The owner or a member can rename a quest. An unknown or inaccessible id
// is "missing" and changes nothing.
async function renameGrimoire(
  owner: UserId,
  id: GrimoireId,
  name: GrimoireName,
): Promise<"saved" | "missing"> {
  const renamed = await withAppErrors("renameGrimoire", () =>
    getDb()
      .update(quests)
      .set({ name })
      .where(and(eq(quests.id, id), grimoireOpenTo(owner)))
      .returning({ id: quests.id }),
  );
  if (renamed.length === 0) {
    return "missing";
  }
  expireReads({ accounts: [owner], quests: [id] });
  return "saved";
}

// Deletes or restores an open quest, keeping its contents and membership.
// Life can't be deleted, so it is "missing" here, as a quest not open to the
// user is.
async function changeGrimoireStatus(
  user: UserId,
  id: GrimoireId,
  status: GrimoireStatus,
): Promise<"saved" | "missing"> {
  const outcome = await writeTransaction(
    "changeGrimoireStatus",
    async (tx): Promise<"saved" | "missing"> => {
      if ((await lockGrimoires(tx, user, [id])) === "missing") {
        return "missing";
      }
      // Recheck membership after obtaining the lock used by member removal.
      const updated = await tx
        .update(quests)
        .set({ status })
        .where(
          and(eq(quests.id, id), eq(quests.life, false), grimoireOpenTo(user)),
        )
        .returning({ id: quests.id });
      if (updated.length === 0) {
        return "missing";
      }
      return "saved";
    },
  );
  if (outcome === "saved") {
    expireReads({ accounts: [user], quests: [id] });
  }
  return outcome;
}

export {
  changeGrimoireStatus,
  ensureLife,
  LIFE_NAME,
  lifeParts,
  renameGrimoire,
  startGrimoire,
};
