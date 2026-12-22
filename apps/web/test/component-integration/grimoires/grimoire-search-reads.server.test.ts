import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { ListPassageKind, Passage } from "@/domain/passages/passage.ts";
import type { Task } from "@/domain/passages/task.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/essay-writes.ts";
import { listGrimoires } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { searchGrimoires } from "@/server/db/features/grimoires/grimoire-search-reads.ts";
import {
  changeGrimoireStatus,
  ensureLife,
} from "@/server/db/features/grimoires/grimoire-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import {
  incrementTally,
  setTallyDay,
} from "@/server/db/features/tallies/tally-writes.ts";
import { readZoteroReferences } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { buryZoteroReference } from "@/server/db/features/zotero/zotero-passage-writes.ts";
import { addDays, localDate } from "@/shared/rules/streaks/streaks.ts";
import {
  addInvitee,
  addMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  checkOffAt,
  taskIdentity,
} from "../../support/test-database/check-off-test-kit.ts";
import {
  noonZone,
  testDatabaseTime,
} from "../../support/test-database/clock-test-kit.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "../essays/essay-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

async function passage(
  owner: User,
  quest: Grimoire,
  name: string,
  type: ListPassageKind,
): Promise<Passage> {
  const list = await savePassage(owner.id, quest.id, { name, type });
  requireTestCondition(
    typeof list === "object" && "id" in list,
    "Passage was not saved",
  );
  return list;
}

async function addTask(
  owner: User,
  quest: Grimoire,
  list: Passage,
  { text }: { readonly text: string },
): Promise<Task> {
  const { list: saved } = await writeAndReadPassage(
    owner.id,
    quest.id,
    list.id,
    { kind: "add", text },
  );
  const task = saved?.tasks.find((item) => item.text === text);
  requireTestCondition(task !== undefined, "Task was not saved");
  return task;
}

describe("search across a user's quests", () => {
  test("returns each task with its passage and its state in grimoire day and passage order", async () => {
    const owner = await testUser();
    const now = await testDatabaseTime();
    const yesterday = await testDatabaseTime(-1);
    const timeZone = noonZone(now);
    await saveTimeZone(owner.id, timeZone);
    const today = localDate(now, timeZone);
    const quest = await testData(owner).quest("Garden");
    const daily = await testData(owner).task(quest, "RaIn check", "daily");
    const earlier = await testData(owner).task(quest, "Rain barrel");
    await checkOffAt(owner, quest, taskIdentity(daily), {
      at: now,
      timeZone,
      cadence: "daily",
    });
    await checkOffAt(owner, quest, taskIdentity(earlier), {
      at: yesterday,
      timeZone,
    });
    await testData(owner).task(quest, "Water plants");
    const plans = await passage(owner, quest, "Rain plans", "task");
    const first = await addTask(owner, quest, plans, { text: "Rain dance" });
    const second = await addTask(owner, quest, plans, { text: "Rain walk" });
    const tallyPassage = await passage(owner, quest, "Rain totals", "tally");
    const tally = await addTask(owner, quest, tallyPassage, {
      text: "Rain drops",
    });

    await expect(
      incrementTally(owner.id, quest.id, { id: tally.id, amount: "2.25" }),
    ).resolves.toBe("saved");
    await expect(
      setTallyDay(owner.id, quest.id, {
        id: tally.id,
        date: addDays(today, -1),
        total: "3",
      }),
    ).resolves.toBe("saved");

    const result = await searchGrimoires(owner.id, "rain");

    expect(result.tasks).toMatchObject([
      {
        id: daily.id,
        type: "task",
        done: true,
        earlier: false,
        number: daily.taskNumber,
        repeats: { cadence: "daily", streak: 1 },
      },
      {
        id: earlier.id,
        type: "task",
        done: true,
        earlier: true,
        number: earlier.taskNumber,
        repeats: undefined,
      },
      {
        id: first.id,
        type: "task",
        text: first.text,
        list: { id: plans.id, name: plans.name, type: "task" },
        quest: { id: quest.id, name: "Garden", shared: false, life: false },
        done: false,
        number: first.taskNumber,
      },
      { id: second.id, type: "task", done: false },
      {
        id: tally.id,
        type: "tally",
        today,
        dayTotal: "2.250000",
        total: "5.250000",
      },
    ]);
    expect(result.passages).toMatchObject([
      {
        id: plans.id,
        name: plans.name,
        type: "task",
        quest: { id: quest.id },
        size: 2,
      },
      { id: tallyPassage.id, type: "tally", size: 1 },
    ]);
    expect((await searchGrimoires(owner.id, "tasks")).passages).toMatchObject([
      { type: "task", size: 1 },
    ]);
  });

  test("searches essay and Zotero passage names, with their sizes", async () => {
    const owner = await testUser();
    const { questId, listId } = await zoteroGrimoire(owner, {
      collection: "Reading",
      items: [
        { bib: bookBib("Austen, Jane", "Orchard") },
        { bib: bookBib("Baldwin, James", "Another Orchard") },
      ],
    });
    const [buried] = await readZoteroReferences(owner.id, questId, listId);
    requireTestCondition(buried !== undefined, "Reference was not imported");

    await expect(
      buryZoteroReference(
        owner.id,
        { questId, listId, referenceId: buried.id },
        true,
      ),
    ).resolves.toBe("saved");

    const essay = await testEssay(owner.id, questId, "Reading notes");
    savedParagraph(
      await saveParagraph(owner.id, essay, {
        text: "Orchard trees grow.",
        citations: [],
      }),
    );
    const search = await searchGrimoires(owner.id, "reading");

    expect(search.passages).toMatchObject([
      { id: listId, type: "zotero-collection", size: 1 },
      { id: essay.essayId, type: "essay", size: 3 },
    ]);
    await expect(searchGrimoires(owner.id, "orchard")).resolves.toStrictEqual({
      passages: [],
      tasks: [],
    });
  });

  test.each([
    { pattern: "%", otherText: "Save 100" },
    { pattern: "_", otherText: "Save 10x" },
    { pattern: "\\", otherText: "Save 10%" },
  ])(
    "treats $pattern literally in names and task text",
    async ({ pattern, otherText }) => {
      const owner = await testUser();
      const quest = await testData(owner).quest();
      const literal = `Save 10${pattern}`;
      const exact = await passage(owner, quest, literal, "task");
      const other = await passage(owner, quest, otherText, "task");
      const match = await addTask(owner, quest, exact, { text: literal });
      await addTask(owner, quest, other, { text: other.name });
      const results = await searchGrimoires(owner.id, pattern);

      expect(results.passages.map(({ id }) => id)).toStrictEqual([exact.id]);
      expect(results.tasks.map(({ id }) => id)).toStrictEqual([match.id]);
      await expect(searchGrimoires(owner.id, " ")).resolves.toStrictEqual({
        passages: [],
        tasks: [],
      });
    },
  );

  test("groups across grimoires open to the user", async () => {
    const [viewer, owner] = await Promise.all([testUser(), testUser()]);
    await ensureLife(viewer.id);
    const life = (await listGrimoires(viewer.id)).find((quest) => quest.life);
    requireTestCondition(life !== undefined, "Life was not created");
    const own = await passage(viewer, life, "Garden", "task");
    const ownTask = await addTask(viewer, life, own, {
      text: "Garden advice",
    });
    const shared = await testData(owner).quest(
      "Shared",
      await testDatabaseTime(1),
    );
    const joined = await passage(owner, shared, "Garden", "task");
    const sharedTask = await addTask(owner, shared, joined, {
      text: "Garden flowers",
    });
    await addMember(owner, shared.id, viewer);
    const deleted = await testData(viewer).quest(
      "Deleted",
      await testDatabaseTime(2),
    );
    const deletedPassage = await passage(viewer, deleted, "Garden", "task");
    const deletedTask = await addTask(viewer, deleted, deletedPassage, {
      text: "Garden tools",
    });
    await changeGrimoireStatus(viewer.id, deleted.id, "deleted");
    const privateGrimoire = await testData(owner).quest("Private");
    const closed = await passage(owner, privateGrimoire, "Garden", "task");
    await addTask(owner, privateGrimoire, closed, { text: "Garden gate" });
    await addInvitee(owner, privateGrimoire.id, viewer);

    const search = await searchGrimoires(viewer.id, "garden");

    expect(search.passages.map(({ id }) => id)).toStrictEqual([
      own.id,
      joined.id,
      deletedPassage.id,
    ]);
    expect(search.tasks).toMatchObject([
      { id: ownTask.id, quest: { id: life.id, life: true, shared: false } },
      {
        id: sharedTask.id,
        quest: { id: shared.id, life: false, shared: true },
      },
      { id: deletedTask.id, quest: { id: deleted.id } },
    ]);

    await expect(
      doesWriteExpireRead(
        () => searchGrimoires(viewer.id, "never seen"),
        () => addTask(owner, shared, joined, { text: "Never seen flowers" }),
      ),
    ).resolves.toBe(true);
  });
});
