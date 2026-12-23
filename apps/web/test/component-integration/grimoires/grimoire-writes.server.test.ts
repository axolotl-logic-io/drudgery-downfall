// What starting a grimoire, making Life and changing a grimoire's status send
// to the database, and what the first two save together.
import { and, asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { GrimoireTemplateId } from "@/domain/features/grimoires/grimoire-template.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/shared/ids.ts";
import {
  changeGrimoireStatus,
  ensureLife,
  LIFE_NAME,
  startGrimoire,
} from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import {
  addMember,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { writeOnceRemoved } from "../../support/test-database/lock-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { tagsExpiredBy } from "../test-database/read-cache-test-kit.ts";

function start(
  owner: UserId,
  templateId: GrimoireTemplateId,
  submissionId: string = crypto.randomUUID(),
): ReturnType<typeof startGrimoire> {
  return startGrimoire(owner, GRIMOIRE_NAME.parse("Garden"), {
    submissionId,
    templateId,
  });
}

// The user's quests with their next task numbers, lists and items in order.
async function savedFor(user: UserId): Promise<unknown> {
  return await getDb()
    .select({
      quest: quests.name,
      life: quests.life,
      next: quests.nextTaskNumber,
      list: passages.name,
      place: passages.position,
      pinned: passages.pinnedPosition,
      item: tasks.text,
      itemPlace: tasks.position,
      number: tasks.taskNumber,
    })
    .from(quests)
    .leftJoin(passages, eq(passages.questId, quests.id))
    .leftJoin(tasks, eq(tasks.listId, passages.id))
    .where(eq(quests.userId, user))
    .orderBy(asc(passages.position), asc(tasks.position));
}

describe("a new grimoire", () => {
  test.each(["starter", "blank"] as const)(
    "takes one statement from the %s template",
    async (templateId) => {
      const user = await testUser();

      await expect(
        statementsOf(() => start(user.id, templateId)),
      ).resolves.toHaveLength(1);
    },
  );

  test("saves its lists, items and task numbers together, once per submission", async () => {
    const user = await testUser();
    const submission = crypto.randomUUID();
    await start(user.id, "starter", submission);
    const saved = await savedFor(user.id);

    expect(saved).toStrictEqual([
      {
        quest: "Garden",
        life: false,
        next: 3,
        list: "Tasks",
        place: 0,
        pinned: 0,
        item: "Add a task",
        itemPlace: 0,
        number: 1,
      },
      {
        quest: "Garden",
        life: false,
        next: 3,
        list: "Tasks",
        place: 0,
        pinned: 0,
        item: "Add an idea",
        itemPlace: 1,
        number: 2,
      },
      {
        quest: "Garden",
        life: false,
        next: 3,
        list: "Ideas",
        place: 1,
        pinned: null,
        item: null,
        itemPlace: null,
        number: null,
      },
    ]);
    await expect(
      start(user.id, "starter", submission),
    ).resolves.toBeUndefined();
    await expect(savedFor(user.id)).resolves.toStrictEqual(saved);
  });
});

describe("life", () => {
  test("takes one statement, is made and pinned once, and expires nothing when it was there", async () => {
    const user = await testUser();

    await expect(statementsOf(() => ensureLife(user.id))).resolves.toHaveLength(
      1,
    );
    await expect(statementsOf(() => ensureLife(user.id))).resolves.toHaveLength(
      1,
    );
    await expect(
      tagsExpiredBy(() => ensureLife(user.id)),
    ).resolves.toStrictEqual(new Set());
    await expect(savedFor(user.id)).resolves.toStrictEqual([
      {
        quest: LIFE_NAME,
        life: true,
        next: 1,
        list: "Tasks",
        place: 0,
        pinned: 0,
        item: null,
        itemPlace: null,
        number: null,
      },
    ]);
    await expect(
      getDb()
        .select({ life: quests.life })
        .from(grimoirePins)
        .innerJoin(quests, eq(quests.id, grimoirePins.questId))
        .where(and(eq(grimoirePins.userId, user.id), quests.life)),
    ).resolves.toStrictEqual([{ life: true }]);
  });

  test("asked for twice at once is made once", async () => {
    const user = await testUser();
    await Promise.all([ensureLife(user.id), ensureLife(user.id)]);

    await expect(savedFor(user.id)).resolves.toHaveLength(1);
  });
});

describe("a grimoire's status", () => {
  test("locks, then writes once, and Life has none to change", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();

    await expect(
      statementsOf(() => changeGrimoireStatus(owner.id, first.id, "deleted")),
    ).resolves.toHaveLength(2);

    await ensureLife(owner.id);
    const [life] = await getDb()
      .select({ id: quests.id })
      .from(quests)
      .where(and(eq(quests.userId, owner.id), quests.life));

    await expect(
      changeGrimoireStatus(owner.id, first.id, "active"),
    ).resolves.toBe("saved");
    await expect(
      changeGrimoireStatus(owner.id, GRIMOIRE_ID.parse(life?.id), "deleted"),
    ).resolves.toBe("missing");
  });

  test("a member removed while their change waits changes nothing", async () => {
    const [{ owner, first }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);

    await expect(
      writeOnceRemoved(member.id, first.id, () =>
        changeGrimoireStatus(member.id, first.id, "deleted"),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(
      getDb()
        .select({ status: quests.status })
        .from(quests)
        .where(eq(quests.id, first.id)),
    ).resolves.toStrictEqual([{ status: "active" }]);
  });
});
