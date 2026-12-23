import { describe, expect, test } from "vitest";
import {
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/features/passages/quick-add-actions.ts";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { QUICK_ADD_MAX_LENGTH } from "@/constants/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { changeGrimoireStatus } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { matching } from "../../support/matchers.mts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  readGrimoirePassage,
  readPassages,
  readTasksNow,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { savedWithHistory } from "./saved-passage-change.ts";

// A new user, signed in, with one quest of the name and its first list.
async function ownerWithGrimoire(name: string): Promise<{
  readonly owner: Awaited<ReturnType<typeof testUser>>;
  readonly quest: Grimoire;
  readonly listId: Awaited<ReturnType<typeof readPassages>>[number]["id"];
}> {
  const owner = await testUser();
  const quest = await testData(owner).quest(name);
  const [list] = await readPassages(owner.id, quest.id);
  requireTestCondition(list !== undefined, "The quest has no Tasks scroll");
  await signIn(owner);
  return { owner, quest, listId: list.id };
}

describe("what Quick Add offers and saves", () => {
  test("a saved item expires the cached list for quest members", async () => {
    const { owner, quest, listId } = await ownerWithGrimoire("Pottery");
    const member = await testUser();
    await addMember(owner, quest.id, member);

    await expect(
      doesWriteExpireRead(
        () => readTasksNow(member.id, quest.id, listId),
        () =>
          saveQuickAdd({ questId: quest.id, listId, text: "Wedge the clay" }),
      ),
    ).resolves.toBe(true);
    await expect(
      readTasksNow(member.id, quest.id, listId),
    ).resolves.toMatchObject([{ text: "Wedge the clay" }]);
  });

  test("use_case_quick_add", async () => {
    const { owner, quest } = await ownerWithGrimoire("Pottery");
    const [offered] = await listQuickAddGrimoires();
    const ideas = offered?.passages.find(({ name }) => name === "Ideas");
    requireTestCondition(ideas !== undefined, "Ideas was not offered");

    expect(offered).toMatchObject({
      id: quest.id,
      passages: [
        { name: "Tasks", type: "task" },
        { name: "Ideas", type: "task" },
      ],
    });

    await expect(
      saveQuickAdd({
        questId: quest.id,
        listId: ideas.id,
        text: "Clay\nGlaze",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.tooLongForPassage,
    });
    await expect(
      readTasksNow(owner.id, quest.id, PASSAGE_ID.parse(ideas.id)),
    ).resolves.toStrictEqual([]);
  });

  test("use_case_quick_add: a task added checked off counts as checked off, and Undo unchecks it", async () => {
    const { owner, quest, listId } = await ownerWithGrimoire("Pottery");
    const counts = await savePassage(owner.id, quest.id, {
      name: "Counts",
      type: "tally",
    });
    requireTestCondition(
      typeof counts === "object" && "id" in counts,
      "The tally list was not saved",
    );

    await expect(
      saveQuickAdd({
        questId: quest.id,
        listId,
        text: "Wedge the clay",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(quest.id, listId, 2));
    // Only a task is checked off: a tally is added as it is.
    await expect(
      saveQuickAdd({
        questId: quest.id,
        listId: counts.id,
        text: "Glazed pots",
        checkedOff: true,
      }),
    ).resolves.toStrictEqual(savedWithHistory(quest.id, counts.id, 1));

    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([
      { text: "Wedge the clay", taskNumber: 1, checkedOff: true },
    ]);
    await expect(
      readTasksNow(owner.id, quest.id, counts.id),
    ).resolves.toMatchObject([
      {
        text: "Glazed pots",
        taskNumber: null,
        checkedOff: false,
        createdAt: matching.any(Date),
      },
    ]);
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 2,
      "checking-off": 1,
    });

    // The check-off is the list's last change, which Undo takes back.
    const contents = await readGrimoirePassage(owner.id, quest.id, listId);
    requireTestCondition(contents !== undefined, "The list was not read");

    await expect(
      writeAndReadPassage(owner.id, quest.id, listId, {
        kind: "undo",
        version: contents.version,
      }),
    ).resolves.toMatchObject({
      result: "saved",
      list: { tasks: [{ text: "Wedge the clay", checkedOff: false }] },
    });
    expect((await readExperience(owner.id)).counts).toStrictEqual({
      ...NO_EVENTS,
      adding: 2,
    });
  });

  test("use_case_quick_add: deleted quests stay out of Quick Add", async () => {
    const { owner, quest: active } = await ownerWithGrimoire("Pottery");
    const deleted = await testData(owner).quest("Old mugs");
    await changeGrimoireStatus(owner.id, deleted.id, "deleted");

    expect((await listQuickAddGrimoires()).map(({ id }) => id)).toStrictEqual([
      active.id,
    ]);

    const [list] = await readPassages(owner.id, deleted.id);
    requireTestCondition(
      list !== undefined,
      "The deleted quest kept its scroll",
    );

    await expect(
      saveQuickAdd({
        questId: deleted.id,
        listId: list.id,
        text: "Too late",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.passageUnavailable,
    });
    await expect(
      readTasksNow(owner.id, deleted.id, list.id),
    ).resolves.toStrictEqual([]);
  });

  test("use_case_quick_add: empty or over-long text is refused with its reason", async () => {
    const { owner, quest } = await ownerWithGrimoire("Pottery");
    const counts = await savePassage(owner.id, quest.id, {
      name: "Counts",
      type: "tally",
    });
    requireTestCondition(
      typeof counts === "object" && "id" in counts,
      "The tally list was not saved",
    );
    const listId = counts.id;
    const target = { questId: quest.id, listId };

    await expect(
      saveQuickAdd({ ...target, text: " \n\t " }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.problem("empty"),
    });
    await expect(
      saveQuickAdd({
        ...target,
        text: "a".repeat(QUICK_ADD_MAX_LENGTH + 1),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: QUICK_ADD_COPY.problem("too-long"),
    });
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toStrictEqual([]);

    const longest = "a".repeat(QUICK_ADD_MAX_LENGTH);

    await expect(
      saveQuickAdd({ ...target, text: `  ${longest}  ` }),
    ).resolves.toStrictEqual(savedWithHistory(quest.id, listId, 1));
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([{ text: longest }]);
  });

  test("use_case_quick_add: a member is offered the shared quest and saves to it", async () => {
    const [{ owner, quest, listId }, member] = await Promise.all([
      ownerWithGrimoire("Shared studio"),
      testUser(),
    ]);
    await addMember(owner, quest.id, member);
    await signIn(member);

    await expect(listQuickAddGrimoires()).resolves.toMatchObject([
      { id: quest.id, sharing: { kind: "joined" } },
    ]);
    await expect(
      saveQuickAdd({ questId: quest.id, listId, text: "Buy glaze" }),
    ).resolves.toStrictEqual(savedWithHistory(quest.id, listId, 1));
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
  });
});
