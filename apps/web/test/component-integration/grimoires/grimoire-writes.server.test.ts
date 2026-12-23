// What starting a grimoire and changing its status send to the database.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  changeGrimoireStatus,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  ownerWithTwoGrimoires,
  sharedQuest,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { writeOnceRemoved } from "../../support/test-database/lock-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

function start(
  owner: UserId,
  submissionId: string = crypto.randomUUID(),
): Promise<Grimoire | undefined> {
  return startGrimoire(owner, GRIMOIRE_NAME.parse("Garden"), {
    submissionId,
  });
}

describe("a new grimoire", () => {
  test("takes one statement", async () => {
    const user = await testUser();

    await expect(statementsOf(() => start(user.id))).resolves.toHaveLength(1);
  });

  test("is saved without passages, once per submission", async () => {
    const user = await testUser();
    const submission = crypto.randomUUID();
    const quest = await start(user.id, submission);
    requireTestCondition(quest !== undefined, "The grimoire was made");

    expect(quest.name).toBe("Garden");
    await expect(start(user.id, submission)).resolves.toBeUndefined();
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([quest]);
    await expect(readPassages(user.id, quest.id)).resolves.toStrictEqual([]);
  });
});

describe("a grimoire's status", () => {
  test("locks, then writes once", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();

    await expect(
      statementsOf(() => changeGrimoireStatus(owner.id, first.id, "deleted")),
    ).resolves.toHaveLength(2);

    await expect(
      changeGrimoireStatus(owner.id, first.id, "active"),
    ).resolves.toBe("saved");
  });

  test("a member removed while their change waits changes nothing", async () => {
    const { member, quest } = await sharedQuest();

    await expect(
      writeOnceRemoved(member.id, quest.id, () =>
        changeGrimoireStatus(member.id, quest.id, "deleted"),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(
      getDb()
        .select({ status: quests.status })
        .from(quests)
        .where(eq(quests.id, quest.id)),
    ).resolves.toStrictEqual([{ status: "active" }]);
  });
});
