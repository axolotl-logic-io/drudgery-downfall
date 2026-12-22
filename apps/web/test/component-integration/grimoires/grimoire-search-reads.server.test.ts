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
import { readMoveGrimoires } from "@/server/db/features/passages/passage-move-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { readGrimoireTallies } from "@/server/db/features/tallies/tally-reads.ts";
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
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "../essays/essay-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

const NOTHING_FOUND = { grimoires: [], passages: [] };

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
  test("returns each passage with its matching tasks, those whose names match first", async () => {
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

    const [starting] = await readPassages(owner.id, quest.id);
    const at = { quest: { id: quest.id, name: "Garden", life: false } };

    expect(result.passages).toMatchObject([
      {
        ...at,
        list: { id: plans.id, name: plans.name, type: "task" },
        matches: [first.id, second.id],
      },
      {
        ...at,
        list: { id: tallyPassage.id, type: "tally" },
        matches: [tally.id],
      },
      {
        ...at,
        list: { id: starting?.id },
        matches: [daily.id, earlier.id],
        contents: [
          { id: daily.id, checkedOff: true },
          { id: earlier.id, checkedOff: true },
          { text: "Water plants", checkedOff: false },
        ],
      },
    ]);
    // A passage found by its name alone comes without its contents.
    expect((await searchGrimoires(owner.id, "tasks")).passages).toMatchObject([
      { list: { id: starting?.id }, matches: [], contents: [] },
    ]);
  });

  test("searches essay and Zotero passage names, not what they hold", async () => {
    const owner = await testUser();
    const { questId, listId } = await zoteroGrimoire(owner, {
      collection: "Reading",
      items: [{ bib: bookBib("Austen, Jane", "Orchard") }],
    });
    const essay = await testEssay(owner.id, questId, "Reading notes");
    savedParagraph(
      await saveParagraph(owner.id, essay, {
        text: "Orchard trees grow.",
        citations: [],
      }),
    );
    const search = await searchGrimoires(owner.id, "reading");

    expect(search.passages).toMatchObject([
      { list: { id: listId, type: "zotero-collection" }, matches: [] },
      { list: { id: essay.essayId, type: "essay" }, matches: [] },
    ]);
    await expect(searchGrimoires(owner.id, "orchard")).resolves.toStrictEqual(
      NOTHING_FOUND,
    );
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

      expect(results.passages).toMatchObject([
        { list: { id: exact.id }, matches: [match.id] },
      ]);
      await expect(searchGrimoires(owner.id, " ")).resolves.toStrictEqual(
        NOTHING_FOUND,
      );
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

    expect(search.passages).toMatchObject([
      {
        quest: { id: life.id, life: true, sharing: { kind: "private" } },
        list: { id: own.id },
        matches: [ownTask.id],
      },
      {
        quest: { id: shared.id, life: false, sharing: { kind: "joined" } },
        list: { id: joined.id },
        matches: [sharedTask.id],
      },
      {
        quest: { id: deleted.id, status: "deleted" },
        list: { id: deletedPassage.id },
        matches: [deletedTask.id],
      },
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

    const { passages } = await searchGrimoires(owner.id, "ferns");

    // The passage whose own name matches comes first.
    expect(passages).toMatchObject([
      {
        quest: { id: old.id },
        list: { id: counts.id, name: "Ferns" },
        matches: [seen.id],
        contents: [{ id: seen.id }],
      },
      {
        quest: { id: garden.id },
        list: { id: plans.id },
        matches: [plant.id],
        contents: [{ id: plant.id }, { id: water.id }],
        tallies: undefined,
      },
    ]);
    // The statement gives what the passage's own reads give.
    expect(passages[0]?.tallies).toStrictEqual(
      await readGrimoireTallies(owner.id, old.id),
    );
    // A task can move within its own grimoire and to the Active ones.
    expect(passages.map(({ moveGrimoires }) => moveGrimoires)).toStrictEqual([
      await readMoveGrimoires(owner.id, old.id),
      await readMoveGrimoires(owner.id, garden.id),
    ]);
  });

  test("sends one statement, however many grimoires match", async () => {
    const owner = await testUser();
    await Promise.all(
      ["First", "Second", "Third"].map(async (name) => {
        const quest = await testData(owner).quest(name);
        const counts = await passage(owner, quest, "Fern counts", "tally");
        await addTask(owner, quest, counts, { text: "Ferns seen" });
        await testEssay(owner.id, quest.id, "Fern essay");
      }),
    );

    await expect(
      statementsOf(() => searchGrimoires(owner.id, "fern")),
    ).resolves.toHaveLength(1);
    // The page adds only its invitations.
    await expect(
      statementsOf(() => readGrimoiresPage(owner.id, "fern")),
    ).resolves.toHaveLength(2);
  });
});
