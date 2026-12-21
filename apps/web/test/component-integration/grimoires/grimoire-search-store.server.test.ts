import { describe, expect, test } from "vitest";
import { searchGrimoires } from "@/server/reads/grimoires/grimoire-search-store.ts";
import { readZoteroReferences } from "@/server/reads/zotero/zotero-passage-reads.ts";
import { saveTimeZone } from "@/server/writes/accounts/users-store.ts";
import { saveParagraph } from "@/server/writes/essays/essay-store.ts";
import {
  changeGrimoireStatus,
  ensureLife,
  listGrimoires,
} from "@/server/writes/grimoires/store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import {
  incrementTally,
  setTallyDay,
} from "@/server/writes/tallies/tally-store.ts";
import { buryZoteroReference } from "@/server/writes/zotero/zotero-passage-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { Grimoire } from "@/shared/contracts/grimoires/grimoire.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { ListPassageKind } from "@/shared/domain/passages/passage.ts";
import {
  addDays,
  type LocalDate,
  localDate,
} from "@/shared/domain/streaks/streaks.ts";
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
import { writeExpiresRead } from "../test-database/read-cache-test-kit.ts";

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
  { text, day }: { readonly text: string; readonly day?: LocalDate },
): Promise<Task> {
  const { list: saved } = await writeAndReadPassage(
    owner.id,
    quest.id,
    list.id,
    {
      kind: "add",
      text,
      day,
    },
  );
  const task = saved?.tasks.find((item) => item.text === text);
  requireTestCondition(task !== undefined, "Task was not saved");
  return task;
}

describe("Grimoire search", () => {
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
    const plain = await passage(owner, quest, "Rain plans", "plain");
    const first = await addTask(owner, quest, plain, { text: "Rain dance" });
    const second = await addTask(owner, quest, plain, { text: "Rain walk" });
    const notePassage = await passage(
      owner,
      quest,
      "Rain journal",
      "quick-note",
    );
    const note = await addTask(owner, quest, notePassage, {
      text: "Rain arrived",
    });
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

    const dates = await passage(owner, quest, "Rain calendar", "date");
    const future = await addTask(owner, quest, dates, {
      text: "Rain tomorrow",
      day: addDays(today, 1),
    });
    const past = await addTask(owner, quest, dates, {
      text: "Rain yesterday",
      day: addDays(today, -1),
    });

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
        type: "plain",
        text: first.text,
        list: { id: plain.id, name: plain.name, type: "plain" },
        quest: { id: quest.id, name: "Garden", shared: false, life: false },
      },
      { id: second.id, type: "plain" },
      { id: note.id, type: "quick-note", createdAt: note.createdAt },
      {
        id: tally.id,
        type: "tally",
        today,
        dayTotal: "2.250000",
        total: "5.250000",
      },
      {
        id: past.id,
        type: "date",
        day: past.day,
        past: true,
        distance: { kind: "past", days: 1 },
      },
      {
        id: future.id,
        type: "date",
        day: future.day,
        past: false,
        distance: { kind: "days", days: 1 },
      },
    ]);
    expect(result.passages).toMatchObject([
      {
        id: plain.id,
        name: plain.name,
        type: "plain",
        quest: { id: quest.id },
        size: 2,
      },
      { id: notePassage.id, type: "quick-note", size: 1 },
      { id: tallyPassage.id, type: "tally", size: 1 },
      { id: dates.id, type: "date", size: 1 },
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
      const exact = await passage(owner, quest, literal, "plain");
      const other = await passage(owner, quest, otherText, "plain");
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
    const own = await passage(viewer, life, "Garden", "plain");
    const ownTask = await addTask(viewer, life, own, {
      text: "Garden advice",
    });
    const shared = await testData(owner).quest(
      "Shared",
      await testDatabaseTime(1),
    );
    const joined = await passage(owner, shared, "Garden", "plain");
    const sharedTask = await addTask(owner, shared, joined, {
      text: "Garden flowers",
    });
    await addMember(owner, shared.id, viewer);
    const deleted = await testData(viewer).quest(
      "Deleted",
      await testDatabaseTime(2),
    );
    const deletedPassage = await passage(viewer, deleted, "Garden", "plain");
    const deletedTask = await addTask(viewer, deleted, deletedPassage, {
      text: "Garden tools",
    });
    await changeGrimoireStatus(viewer.id, deleted.id, "deleted");
    const privateGrimoire = await testData(owner).quest("Private");
    const closed = await passage(owner, privateGrimoire, "Garden", "plain");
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
      writeExpiresRead(
        () => searchGrimoires(viewer.id, "never seen"),
        () => addTask(owner, shared, joined, { text: "Never seen flowers" }),
      ),
    ).resolves.toBe(true);
  });
});
