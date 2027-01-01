import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  testData,
  testEssay,
  writeAndReadPassage,
} from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGoalTallies,
  readMoveGoals,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { bookBib, zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { searchGoals } from "@/server/features/goals/goal-search-reads.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";

const DAYS_TO_REST = -31;
const DAYS_TO_STAY = -29;

const NOTHING_FOUND = { goals: [], passages: [], pending: [] };

async function addTask(
  owner: User,
  goal: Goal,
  kind: "habits" | "tasks" | "tallies",
  { text, label }: { readonly text: string; readonly label?: string },
): Promise<Task> {
  const { [kind]: collection } = await startingPassages(owner.id, goal.id);
  const { passage: saved } = await writeAndReadPassage(owner.id, goal.id, collection.id, {
    kind: "add",
    text,
    label,
  });
  const task = saved?.tasks.find((each) => each.text === text);
  requireTestCondition(task !== undefined, "Task was not saved");
  return task;
}

describe("search across a user's goals", () => {
  test("returns each collection with the items whose text or label matches", async () => {
    const owner = await testUser();
    const goal = await testData(owner).goal("Garden");
    const daily = await testData(owner).task(goal, "RaIn check", "daily");
    const earlier = await testData(owner).task(goal, "Rain barrel");
    await checkOffAt(owner, goal, taskIdentity(daily), {
      at: new Date(),
      timeZone: "UTC",
      cadence: "daily",
    });
    await checkOffAt(owner, goal, taskIdentity(earlier), {
      at: daysFromNow(-1),
      timeZone: "UTC",
    });
    await testData(owner).task(goal, "Water plants");
    const labelled = await addTask(owner, goal, "tasks", {
      text: "Buy boots",
      label: "Rain plans",
    });
    const tally = await addTask(owner, goal, "tallies", { text: "Rain drops" });

    const { passages } = await searchGoals(owner.id, "rain");

    const { habits, tasks, tallies } = await startingPassages(owner.id, goal.id);
    const at = { goal: { id: goal.id, name: "Garden" } };

    expect(passages).toMatchObject([
      {
        ...at,
        passage: { id: habits.id, type: "habit" },
        matches: [daily.id],
        contents: [{ id: daily.id, checkedOff: true }],
      },
      {
        ...at,
        passage: { id: tasks.id, type: "task" },
        matches: [earlier.id, labelled.id],
        contents: [
          { id: earlier.id, checkedOff: true },
          { text: "Water plants", checkedOff: false },
          { id: labelled.id, label: { name: "Rain plans" } },
        ],
      },
      {
        ...at,
        passage: { id: tallies.id, type: "tally" },
        matches: [tally.id],
      },
    ]);
  });

  test("searches the names of essays and Zotero Lists, not what they hold", async () => {
    const owner = await testUser();
    const { goalId, passageId } = await zoteroGoal(owner, {
      collection: "Reading",
      items: [{ bib: bookBib("Austen, Jane", "Orchard") }],
    });
    const essay = await testEssay(owner.id, goalId, "Reading notes");
    savedParagraph(
      await saveParagraph(owner.id, essay, {
        place: { kind: "end" },
        text: "Orchard trees grow.",
        citations: [],
      }),
    );
    const search = await searchGoals(owner.id, "reading");

    expect(search.passages).toMatchObject([
      { passage: { id: passageId, type: "zotero-collection" }, matches: [] },
      { passage: { id: essay.essayId, type: "essay" }, matches: [] },
    ]);
    await expect(searchGoals(owner.id, "orchard")).resolves.toStrictEqual(NOTHING_FOUND);
  });

  test.for([
    { pattern: "%", otherText: "Save 100" },
    { pattern: "_", otherText: "Save 10x" },
    { pattern: "\\", otherText: "Save 10%" },
  ])("treats $pattern literally in names and task text", async ({ pattern, otherText }) => {
    const owner = await testUser();
    const goal = await testData(owner).goal();
    const literal = `Save 10${pattern}`;
    const { goalId, essayId } = await testEssay(owner.id, goal.id, literal);
    await testEssay(owner.id, goal.id, otherText);
    const match = await addTask(owner, goal, "tasks", { text: literal });
    await addTask(owner, goal, "tasks", { text: otherText });
    const { tasks } = await startingPassages(owner.id, goalId);
    const results = await searchGoals(owner.id, pattern);

    expect(results.passages).toMatchObject([
      { passage: { id: essayId }, matches: [] },
      { passage: { id: tasks.id }, matches: [match.id] },
    ]);
  });

  test("groups across goals open to the user", async () => {
    const [viewer, owner] = await Promise.all([testUser(), testUser()]);
    const ownGoal = await testData(viewer).goal("Own");
    const ownTask = await addTask(viewer, ownGoal, "tasks", {
      text: "Garden advice",
    });
    const shared = await testData(owner).goal("Shared", daysFromNow(1));
    const sharedTask = await addTask(owner, shared, "tasks", {
      text: "Garden flowers",
    });
    await addMember(owner, shared.id, viewer);
    const deleted = await testData(viewer).goal("Deleted", daysFromNow(2));
    const deletedTask = await addTask(viewer, deleted, "tasks", {
      text: "Garden tools",
    });
    await changeGoalStatus(viewer.id, deleted.id, "deleted");
    const privateGoal = await testData(owner).goal("Private");
    await addTask(owner, privateGoal, "tasks", { text: "Garden gate" });
    await addInvitee(owner, privateGoal.id, viewer);

    const search = await searchGoals(viewer.id, "garden");

    expect(search.passages).toMatchObject([
      {
        goal: { id: ownGoal.id, sharing: { kind: "private" } },
        passage: { type: "task" },
        matches: [ownTask.id],
      },
      {
        goal: { id: shared.id, sharing: { kind: "joined" } },
        passage: { type: "task" },
        matches: [sharedTask.id],
      },
      {
        goal: { id: deleted.id, status: "deleted" },
        passage: { type: "task" },
        matches: [deletedTask.id],
      },
    ]);

    await expect(
      doesWriteExpireRead(
        () => searchGoals(viewer.id, "never seen"),
        () => addTask(owner, shared, "tasks", { text: "Never seen flowers" }),
      ),
    ).resolves.toBe(true);
  });

  test("shows the matches of two collections with their contents, one in a deleted goal", async () => {
    const owner = await testUser();
    const garden = await testData(owner).goal("Garden");
    const plant = await addTask(owner, garden, "tasks", { text: "Plant ferns" });
    const water = await addTask(owner, garden, "tasks", { text: "Water" });
    const old = await testData(owner).goal("Old garden", daysFromNow(1));
    const seen = await addTask(owner, old, "tallies", { text: "Ferns seen" });
    await changeGoalStatus(owner.id, old.id, "deleted");

    const { passages } = await searchGoals(owner.id, "ferns");

    expect(passages).toMatchObject([
      {
        goal: { id: garden.id },
        passage: { type: "task" },
        matches: [plant.id],
        contents: [{ id: plant.id }, { id: water.id }],
        tallies: undefined,
      },
      {
        goal: { id: old.id },
        passage: { type: "tally" },
        matches: [seen.id],
        contents: [{ id: seen.id }],
      },
    ]);
    expect(passages[1]?.tallies).toStrictEqual(await readGoalTallies(owner.id, old.id));
    expect(passages.map(({ moveGoals }) => moveGoals)).toStrictEqual([
      await readMoveGoals(owner.id, garden.id),
      await readMoveGoals(owner.id, old.id),
    ]);
  });

  test("finds goals by name, the newest activity first, and marks those that rest", async () => {
    const owner = await testUser();
    const resting = await testData(owner).goal("Fern garden", daysFromNow(DAYS_TO_REST));
    const recent = await testData(owner).goal("FERN walk", daysFromNow(DAYS_TO_STAY));
    await testData(owner).goal("Moss");

    const { goals } = await searchGoals(owner.id, "fern");

    expect(goals).toMatchObject([
      { goal: { id: recent.id }, resting: false },
      { goal: { id: resting.id }, resting: true },
    ]);
  });
});
