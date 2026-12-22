import { describe, expect, test } from "vitest";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { ListPassageKind, Passage } from "@/domain/passages/passage.ts";
import type { Task } from "@/domain/passages/task.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { searchGrimoires } from "@/server/db/features/grimoires/grimoire-search-reads.ts";
import {
  changeGrimoireStatus,
  ensureLife,
} from "@/server/db/features/grimoires/grimoire-writes.ts";
import { readGrimoiresPage } from "@/server/db/features/grimoires/grimoires-page-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { readGrimoireZoteroReferences } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import { buryZoteroReference } from "@/server/db/features/zotero/zotero-reference-writes.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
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
  test("returns each task with its passage, in passage order, and counts a passage's open tasks", async () => {
    const owner = await testUser();
    const now = await testDatabaseTime();
    const yesterday = await testDatabaseTime(-1);
    const timeZone = noonZone(now);
    await saveTimeZone(owner.id, timeZone);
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

    const result = await searchGrimoires(owner.id, "rain");

    const grimoire = {
      id: quest.id,
      name: "Garden",
      shared: false,
      life: false,
    };
    const [starting] = await readPassages(owner.id, quest.id);
    const at = { type: "task", quest: grimoire };

    expect(result.tasks).toStrictEqual([
      { ...at, id: daily.id, listId: starting?.id },
      { ...at, id: earlier.id, listId: starting?.id },
      { ...at, id: first.id, listId: plans.id },
      { ...at, id: second.id, listId: plans.id },
      { ...at, id: tally.id, listId: tallyPassage.id, type: "tally" },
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
    const references = await readGrimoireZoteroReferences(owner.id, questId);
    const [buried] = references.get(listId) ?? [];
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

  test("shows the matches of two passages with their contents, one in a deleted grimoire", async () => {
    const owner = await testUser();
    const garden = await testData(owner).quest("Garden");
    const plans = await passage(owner, garden, "Plans", "task");
    const plant = await addTask(owner, garden, plans, { text: "Plant ferns" });
    const water = await addTask(owner, garden, plans, { text: "Water" });
    const old = await testData(owner).quest(
      "Old garden",
      await testDatabaseTime(1),
    );
    const counts = await passage(owner, old, "Ferns", "tally");
    const seen = await addTask(owner, old, counts, { text: "Ferns seen" });
    await changeGrimoireStatus(owner.id, old.id, "deleted");

    const { matches } = await readGrimoiresPage(owner.id, "ferns");

    // The passage whose own name matches comes first.
    expect(matches).toMatchObject([
      {
        quest: { id: old.id },
        listId: counts.id,
        passage: { id: counts.id, name: "Ferns", size: 1 },
        matches: [seen.id],
        folio: { list: { id: counts.id }, contents: [{ id: seen.id }] },
        tallies: { quest: { id: old.id }, tallies: [{ id: seen.id }] },
      },
      {
        quest: { id: garden.id },
        listId: plans.id,
        passage: undefined,
        matches: [plant.id],
        folio: {
          list: { id: plans.id },
          contents: [{ id: plant.id }, { id: water.id }],
        },
        tallies: undefined,
      },
    ]);
    // A task can move within its own grimoire and to the Active ones.
    expect(
      matches.map(({ moveGrimoires }) => moveGrimoires.map(({ id }) => id)),
    ).toStrictEqual([[old.id, garden.id], [garden.id]]);
  });
});
