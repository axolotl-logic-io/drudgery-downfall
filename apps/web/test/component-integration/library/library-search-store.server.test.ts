import { describe, expect, test } from "vitest";
import { saveTimeZone, type User } from "@/accounts/users-store.ts";
import { saveParagraph } from "@/essays/essay-store.ts";
import {
  countLibrarySpells,
  searchLibrary,
} from "@/library/library-search-store.ts";
import type { ItemListType } from "@/lists/list.ts";
import type { ListItem } from "@/lists/list-item-store.ts";
import { type List, saveList } from "@/lists/list-store.ts";
import {
  changeQuestStatus,
  ensureLife,
  listQuests,
  type Quest,
} from "@/quests/store.ts";
import { addDays, type LocalDate, localDate } from "@/streaks/streaks.ts";
import { incrementTally, setTallyDay } from "@/tallies/tally-store.ts";
import {
  buryZoteroReference,
  readZoteroReferences,
} from "@/zotero/zotero-list-store.ts";
import {
  addInvitee,
  addMember,
} from "../../support/quests/quest-members-test-kit.ts";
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
  writeAndReadList,
} from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { bookBib, zoteroQuest } from "../../support/zotero/zotero-test-kit.ts";
import { savedParagraph, testEssay } from "../essays/essay-test-kit.ts";
import { writeExpiresRead } from "../test-database/read-cache-test-kit.ts";

async function passage(
  owner: User,
  quest: Quest,
  name: string,
  type: ItemListType,
): Promise<List> {
  const list = await saveList(owner.id, quest.id, { name, type });
  requireTestCondition(
    typeof list === "object" && "id" in list,
    "Passage was not saved",
  );
  return list;
}

async function addSpell(
  owner: User,
  quest: Quest,
  list: List,
  { text, day }: { readonly text: string; readonly day?: LocalDate },
): Promise<ListItem> {
  const { list: saved } = await writeAndReadList(owner.id, quest.id, list.id, {
    kind: "add",
    text,
    day,
  });
  const spell = saved?.listItems.find((item) => item.text === text);
  requireTestCondition(spell !== undefined, "Spell was not saved");
  return spell;
}

describe("Library search", () => {
  test("returns each spell with its passage and its state in grimoire day and passage order", async () => {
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
    const first = await addSpell(owner, quest, plain, { text: "Rain dance" });
    const second = await addSpell(owner, quest, plain, { text: "Rain walk" });
    const noteList = await passage(owner, quest, "Rain journal", "quick-note");
    const note = await addSpell(owner, quest, noteList, {
      text: "Rain arrived",
    });
    const tallyList = await passage(owner, quest, "Rain totals", "tally");
    const tally = await addSpell(owner, quest, tallyList, {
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
    const future = await addSpell(owner, quest, dates, {
      text: "Rain tomorrow",
      day: addDays(today, 1),
    });
    const past = await addSpell(owner, quest, dates, {
      text: "Rain yesterday",
      day: addDays(today, -1),
    });

    const spellsAcrossAllTypes = 9;

    await expect(countLibrarySpells(owner.id)).resolves.toBe(
      spellsAcrossAllTypes,
    );

    const result = await searchLibrary(owner.id, "rain");

    expect(result.spells).toMatchObject([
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
      { id: noteList.id, type: "quick-note", size: 1 },
      { id: tallyList.id, type: "tally", size: 1 },
      { id: dates.id, type: "date", size: 1 },
    ]);
    expect((await searchLibrary(owner.id, "tasks")).passages).toMatchObject([
      { type: "task", size: 1 },
    ]);
  });

  test("searches essay and Zotero passage names, with their sizes", async () => {
    const owner = await testUser();
    const { questId, listId } = await zoteroQuest(owner, {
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
    const search = await searchLibrary(owner.id, "reading");

    expect(search.passages).toMatchObject([
      { id: listId, type: "zotero-collection", size: 1 },
      { id: essay.essayId, type: "essay", size: 3 },
    ]);
    await expect(countLibrarySpells(owner.id)).resolves.toBe(0);
    await expect(searchLibrary(owner.id, "orchard")).resolves.toStrictEqual({
      passages: [],
      spells: [],
    });
  });

  test.each([
    { pattern: "%", otherText: "Save 100" },
    { pattern: "_", otherText: "Save 10x" },
    { pattern: "\\", otherText: "Save 10%" },
  ])(
    "treats $pattern literally in names and spell text",
    async ({ pattern, otherText }) => {
      const owner = await testUser();
      const quest = await testData(owner).quest();
      const literal = `Save 10${pattern}`;
      const exact = await passage(owner, quest, literal, "plain");
      const other = await passage(owner, quest, otherText, "plain");
      const match = await addSpell(owner, quest, exact, { text: literal });
      await addSpell(owner, quest, other, { text: other.name });
      const results = await searchLibrary(owner.id, pattern);

      expect(results.passages.map(({ id }) => id)).toStrictEqual([exact.id]);
      expect(results.spells.map(({ id }) => id)).toStrictEqual([match.id]);
      await expect(searchLibrary(owner.id, " ")).resolves.toStrictEqual({
        passages: [],
        spells: [],
      });
    },
  );

  test("groups across grimoires open to the user and counts only Active spells", async () => {
    const [viewer, owner] = await Promise.all([testUser(), testUser()]);
    await ensureLife(viewer.id);
    const life = (await listQuests(viewer.id)).find((quest) => quest.life);
    requireTestCondition(life !== undefined, "Life was not created");
    const own = await passage(viewer, life, "Garden", "plain");
    const ownSpell = await addSpell(viewer, life, own, {
      text: "Garden advice",
    });
    const shared = await testData(owner).quest(
      "Shared",
      await testDatabaseTime(1),
    );
    const joined = await passage(owner, shared, "Garden", "plain");
    const sharedSpell = await addSpell(owner, shared, joined, {
      text: "Garden flowers",
    });
    await addMember(owner, shared.id, viewer);
    const deleted = await testData(viewer).quest(
      "Deleted",
      await testDatabaseTime(2),
    );
    const deletedPassage = await passage(viewer, deleted, "Garden", "plain");
    const deletedSpell = await addSpell(viewer, deleted, deletedPassage, {
      text: "Garden tools",
    });
    await changeQuestStatus(viewer.id, deleted.id, "deleted");
    const privateQuest = await testData(owner).quest("Private");
    const closed = await passage(owner, privateQuest, "Garden", "plain");
    await addSpell(owner, privateQuest, closed, { text: "Garden gate" });
    await addInvitee(owner, privateQuest.id, viewer);

    const search = await searchLibrary(viewer.id, "garden");

    expect(search.passages.map(({ id }) => id)).toStrictEqual([
      own.id,
      joined.id,
      deletedPassage.id,
    ]);
    expect(search.spells).toMatchObject([
      { id: ownSpell.id, quest: { id: life.id, life: true, shared: false } },
      {
        id: sharedSpell.id,
        quest: { id: shared.id, life: false, shared: true },
      },
      { id: deletedSpell.id, quest: { id: deleted.id } },
    ]);

    const activeSpells = 2;

    await expect(countLibrarySpells(viewer.id)).resolves.toBe(activeSpells);
    await expect(
      writeExpiresRead(
        () => countLibrarySpells(viewer.id),
        () => addSpell(owner, shared, joined, { text: "More flowers" }),
      ),
    ).resolves.toBe(true);
    await expect(countLibrarySpells(viewer.id)).resolves.toBe(activeSpells + 1);
    await expect(
      writeExpiresRead(
        () => searchLibrary(viewer.id, "never seen"),
        () => addSpell(owner, shared, joined, { text: "Never seen flowers" }),
      ),
    ).resolves.toBe(true);
  });
});
