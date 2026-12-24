import { describe, expect, test } from "vitest";
import {
  savedParagraph,
  testEssay,
} from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addInvitee,
  addMember,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  savedPassage,
  testData,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGrimoireTallies,
  readMoveGrimoires,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  bookBib,
  zoteroGrimoire,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type {
  ListPassageKind,
  Passage,
} from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { searchGrimoires } from "@/server/features/grimoires/grimoire-search-reads.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";

// Days from now, on either side of the 30 quiet days that make one rest.
const DAYS_TO_REST = -31;
const DAYS_TO_STAY = -29;

const NOTHING_FOUND = { grimoires: [], passages: [], pending: [] };

function addPassage(
  owner: User,
  grimoire: Grimoire,
  name: string,
  type: ListPassageKind,
): Promise<Passage> {
  return savedPassage(owner.id, grimoire.id, { name, type });
}

async function addTask(
  owner: User,
  grimoire: Grimoire,
  passage: Passage,
  { text }: { readonly text: string },
): Promise<Task> {
  const { passage: saved } = await writeAndReadPassage(
    owner.id,
    grimoire.id,
    passage.id,
    { kind: "add", text },
  );
  const task = saved?.tasks.find((each) => each.text === text);
  requireTestCondition(task !== undefined, "Task was not saved");
  return task;
}

describe("search across a user's grimoires", () => {
  test("returns each passage with its matching tasks, those whose names match first", async () => {
    const owner = await testUser();
    const now = new Date();
    const yesterday = daysFromNow(-1);
    const grimoire = await testData(owner).grimoire("Garden");
    const daily = await testData(owner).task(grimoire, "RaIn check", "daily");
    const earlier = await testData(owner).task(grimoire, "Rain barrel");
    await checkOffAt(owner, grimoire, taskIdentity(daily), {
      at: now,
      timeZone: "UTC",
      cadence: "daily",
    });
    await checkOffAt(owner, grimoire, taskIdentity(earlier), {
      at: yesterday,
      timeZone: "UTC",
    });
    await testData(owner).task(grimoire, "Water plants");
    const plans = await addPassage(owner, grimoire, "Rain plans", "task");
    const first = await addTask(owner, grimoire, plans, { text: "Rain dance" });
    const second = await addTask(owner, grimoire, plans, { text: "Rain walk" });
    const tallyPassage = await addPassage(
      owner,
      grimoire,
      "Rain totals",
      "tally",
    );
    const tally = await addTask(owner, grimoire, tallyPassage, {
      text: "Rain drops",
    });

    const result = await searchGrimoires(owner.id, "rain");

    const { tasks: starting } = await startingPassages(owner.id, grimoire.id);
    const at = { grimoire: { id: grimoire.id, name: "Garden" } };

    expect(result.passages).toMatchObject([
      {
        ...at,
        passage: { id: plans.id, name: plans.name, type: "task" },
        matches: [first.id, second.id],
      },
      {
        ...at,
        passage: { id: tallyPassage.id, type: "tally" },
        matches: [tally.id],
      },
      {
        ...at,
        passage: { id: starting.id },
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
      { passage: { id: starting.id }, matches: [], contents: [] },
    ]);
  });

  test("searches essay and Zotero passage names, not what they hold", async () => {
    const owner = await testUser();
    const { grimoireId, passageId } = await zoteroGrimoire(owner, {
      collection: "Reading",
      items: [{ bib: bookBib("Austen, Jane", "Orchard") }],
    });
    const essay = await testEssay(owner.id, grimoireId, "Reading notes");
    savedParagraph(
      await saveParagraph(owner.id, essay, {
        text: "Orchard trees grow.",
        citations: [],
      }),
    );
    const search = await searchGrimoires(owner.id, "reading");

    expect(search.passages).toMatchObject([
      { passage: { id: passageId, type: "zotero-collection" }, matches: [] },
      { passage: { id: essay.essayId, type: "essay" }, matches: [] },
    ]);
    await expect(searchGrimoires(owner.id, "orchard")).resolves.toStrictEqual(
      NOTHING_FOUND,
    );
  });

  test.for([
    { pattern: "%", otherText: "Save 100" },
    { pattern: "_", otherText: "Save 10x" },
    { pattern: "\\", otherText: "Save 10%" },
  ])(
    "treats $pattern literally in names and task text",
    async ({ pattern, otherText }) => {
      const owner = await testUser();
      const grimoire = await testData(owner).grimoire();
      const literal = `Save 10${pattern}`;
      const exact = await addPassage(owner, grimoire, literal, "task");
      const other = await addPassage(owner, grimoire, otherText, "task");
      const match = await addTask(owner, grimoire, exact, { text: literal });
      await addTask(owner, grimoire, other, { text: other.name });
      const results = await searchGrimoires(owner.id, pattern);

      expect(results.passages).toMatchObject([
        { passage: { id: exact.id }, matches: [match.id] },
      ]);
      await expect(searchGrimoires(owner.id, " ")).resolves.toStrictEqual(
        NOTHING_FOUND,
      );
    },
  );

  test("groups across grimoires open to the user", async () => {
    const [viewer, owner] = await Promise.all([testUser(), testUser()]);
    const ownGrimoire = await testData(viewer).grimoire("Own");
    const own = await addPassage(viewer, ownGrimoire, "Garden", "task");
    const ownTask = await addTask(viewer, ownGrimoire, own, {
      text: "Garden advice",
    });
    const shared = await testData(owner).grimoire("Shared", daysFromNow(1));
    const joined = await addPassage(owner, shared, "Garden", "task");
    const sharedTask = await addTask(owner, shared, joined, {
      text: "Garden flowers",
    });
    await addMember(owner, shared.id, viewer);
    const deleted = await testData(viewer).grimoire("Deleted", daysFromNow(2));
    const deletedPassage = await addPassage(viewer, deleted, "Garden", "task");
    const deletedTask = await addTask(viewer, deleted, deletedPassage, {
      text: "Garden tools",
    });
    await changeGrimoireStatus(viewer.id, deleted.id, "deleted");
    const privateGrimoire = await testData(owner).grimoire("Private");
    const closed = await addPassage(owner, privateGrimoire, "Garden", "task");
    await addTask(owner, privateGrimoire, closed, { text: "Garden gate" });
    await addInvitee(owner, privateGrimoire.id, viewer);

    const search = await searchGrimoires(viewer.id, "garden");

    expect(search.passages).toMatchObject([
      {
        grimoire: { id: ownGrimoire.id, sharing: { kind: "private" } },
        passage: { id: own.id },
        matches: [ownTask.id],
      },
      {
        grimoire: { id: shared.id, sharing: { kind: "joined" } },
        passage: { id: joined.id },
        matches: [sharedTask.id],
      },
      {
        grimoire: { id: deleted.id, status: "deleted" },
        passage: { id: deletedPassage.id },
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
    const garden = await testData(owner).grimoire("Garden");
    const plans = await addPassage(owner, garden, "Plans", "task");
    const plant = await addTask(owner, garden, plans, { text: "Plant ferns" });
    const water = await addTask(owner, garden, plans, { text: "Water" });
    const old = await testData(owner).grimoire("Old garden", daysFromNow(1));
    const counts = await addPassage(owner, old, "Ferns", "tally");
    const seen = await addTask(owner, old, counts, { text: "Ferns seen" });
    await changeGrimoireStatus(owner.id, old.id, "deleted");

    const { passages } = await searchGrimoires(owner.id, "ferns");

    // The passage whose own name matches comes first.
    expect(passages).toMatchObject([
      {
        grimoire: { id: old.id },
        passage: { id: counts.id, name: "Ferns" },
        matches: [seen.id],
        contents: [{ id: seen.id }],
      },
      {
        grimoire: { id: garden.id },
        passage: { id: plans.id },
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

  test("finds grimoires by name, the newest activity first, and marks those that rest", async () => {
    const owner = await testUser();
    const resting = await testData(owner).grimoire(
      "Fern garden",
      daysFromNow(DAYS_TO_REST),
    );
    const recent = await testData(owner).grimoire(
      "FERN walk",
      daysFromNow(DAYS_TO_STAY),
    );
    await testData(owner).grimoire("Moss");

    const { grimoires } = await searchGrimoires(owner.id, "fern");

    expect(grimoires).toMatchObject([
      { grimoire: { id: recent.id }, resting: false },
      { grimoire: { id: resting.id }, resting: true },
    ]);
  });
});
