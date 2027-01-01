import { describe, expect, test } from "vitest";
import { counts } from "#tests/runners/vitest/server/features/passages/relocation-test-kit.ts";
import { readHabitGoals } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { addedAt } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { lifetimesOf } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { morningTasks } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { bookBib, zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { GoalView } from "@/domain/features/goals/goal-view.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { addEssayNote } from "@/server/features/essays/essay-note-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { type GoalPage, readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { SECONDS_PER_DAY } from "@/shared/constants/time.ts";
import { localDate } from "@/shared/local-date.ts";

const MANY = 6;
/** Long enough to start before the days that a habit shows. */
const DAYS_KEPT_UP = 10;

interface FullGoal {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly tasks: PassageId;
  readonly essay: EssayAddress;
  readonly zotero: PassageId;
}

function numbered(size: number): readonly string[] {
  return Array.from({ length: size }, (_, index) => `Fox ${index}`);
}

async function addTasks(
  { owner, goalId }: Pick<FullGoal, "owner" | "goalId">,
  passage: PassageId,
  texts: readonly string[],
): Promise<void> {
  const [text, ...rest] = texts;
  if (text === undefined) {
    return;
  }
  await writePassageContents(owner.id, goalId, passage, {
    kind: "add",
    text,
  });
  await addTasks({ owner, goalId }, passage, rest);
}

async function fullGoal(size: number): Promise<FullGoal> {
  const owner = await testUser();
  const names = numbered(size);
  const { goalId, passageId: zotero } = await zoteroGoal(owner, {
    items: names.map((name) => ({
      bib: bookBib(name, "Emma"),
      citation: `(${name})`,
    })),
  });
  const { tasks, habits, tallies } = await startingPassages(owner.id, goalId);
  await addTasks({ owner, goalId }, tasks.id, names);
  await addTasks({ owner, goalId }, habits.id, names);
  await addTasks({ owner, goalId }, tallies.id, names);
  const essay = await testEssay(owner.id, goalId, "Rivers");
  await saveParagraph(owner.id, essay, {
    place: { kind: "end" },
    text: names.join("\n\n"),
  });
  await Promise.all(names.map((text) => addEssayNote(owner.id, essay, text)));
  await Promise.all(
    names.map(async (name) => {
      await testData(owner).goal(name);
      await addMember(owner, goalId, await testUser());
    }),
  );
  return { owner, goalId, tasks: tasks.id, essay, zotero };
}

const VIEWS: [string, (full: FullGoal) => GoalView][] = [
  ["its Contents", (): GoalView => ({ section: "overview", citing: false })],
  ["its History", (): GoalView => ({ section: "history", citing: false })],
  ["its Members", (): GoalView => ({ section: "members", citing: false })],
  [
    "an essay",
    ({ essay }: FullGoal): GoalView => ({
      section: essay.essayId,
      citing: false,
    }),
  ],
  [
    "a paragraph's editor",
    ({ essay }: FullGoal): GoalView => ({
      section: essay.essayId,
      citing: true,
    }),
  ],
  [
    "a Zotero passage",
    ({ zotero }: FullGoal): GoalView => ({
      section: zotero,
      citing: false,
    }),
  ],
];

/** How many things each list on the page has. */
function sizesOf(page: GoalPage | undefined): readonly number[] {
  const section = page?.section;
  switch (section?.kind) {
    case "contents": {
      const { passages, tallies } = section.folio;
      const tasks = passages.find(({ passage }) => passage.type === "task")?.content;
      return [
        tasks?.kind === "list" ? tasks.contents.length : 0,
        tallies?.tallies.length ?? 0,
        section.habits.habits.length,
      ];
    }
    case "history":
      return [section.history.tallies.length, section.history.habits.length];
    case "members":
      return [section.people.members.length];
    case "essay":
      return [section.essay.notes.length];
    case "zotero":
      return [section.zotero.references.length];
    default:
      return [];
  }
}

async function isKeptToMidnight({ owner, goalId }: FullGoal, view: GoalView): Promise<boolean> {
  const lifetimes = await lifetimesOf(() => readGoalPage(owner.id, goalId, view));
  return lifetimes.some(
    (each) =>
      typeof each === "object" && each.expire !== undefined && each.expire <= SECONDS_PER_DAY,
  );
}

describe("the read of a goal's page", () => {
  test.for(VIEWS)("shows all that %s holds", async ([, viewOf]) => {
    const full = await fullGoal(MANY);
    const page = await readGoalPage(full.owner.id, full.goalId, viewOf(full));

    expect(new Set(sizesOf(page))).toStrictEqual(new Set([MANY]));
  });

  test("is kept only to midnight when the section counts today", async () => {
    const full = await fullGoal(1);

    const kept = await Promise.all(
      VIEWS.map(([name, viewOf]) => [name, viewOf(full)] as const).map(async ([name, view]) => [
        name,
        await isKeptToMidnight(full, view),
      ]),
    );

    expect(Object.fromEntries(kept)).toStrictEqual({
      "its Contents": true,
      "its History": true,
      "its Members": false,
      "an essay": true,
      "a paragraph's editor": true,
      "a Zotero passage": false,
    });
  });

  test("finds nothing for someone the goal isn't open to", async () => {
    const full = await fullGoal(1);
    const outsider = await testUser();

    await expect(
      Promise.all(VIEWS.map(([, viewOf]) => readGoalPage(outsider.id, full.goalId, viewOf(full)))),
    ).resolves.toStrictEqual(VIEWS.map(() => undefined));
  });

  test("says of a collection's old address only that it is one", async () => {
    const full = await fullGoal(1);
    const view: GoalView = { section: full.tasks, citing: false };
    const outsider = await testUser();

    const page = await readGoalPage(full.owner.id, full.goalId, view);

    expect(page?.section).toStrictEqual({ kind: "collection" });
    await expect(isKeptToMidnight(full, view)).resolves.toBe(false);
    await expect(readGoalPage(outsider.id, full.goalId, view)).resolves.toBeUndefined();
  });

  test("has each habit's last days and the streak before them, as Home has them", async () => {
    const { owner, goal, stretch } = await morningTasks();
    await addedAt(goal, daysFromNow(-DAYS_KEPT_UP));
    await checkOffAt(
      owner,
      goal,
      taskIdentity(stretch),
      ...Array.from({ length: DAYS_KEPT_UP }, (_, index) => ({
        at: daysFromNow(index - DAYS_KEPT_UP),
        timeZone: "UTC",
      })),
    );

    const page = await readGoalPage(owner.id, goal.id, { section: "overview", citing: false });
    requireTestCondition(page?.section.kind === "contents", "The goal's page has its contents");
    const { habits } = page.section;

    expect(habits.habits).toMatchObject([
      {
        habit: { id: stretch.id },
        days: Array.from({ length: STREAK_TABLE_DAYS - 1 }, (_, index) => ({
          date: localDate(daysFromNow(index + 1 - STREAK_TABLE_DAYS), "UTC"),
          times: 1,
        })),
        earlier: { length: DAYS_KEPT_UP + 1 - STREAK_TABLE_DAYS },
      },
    ]);
    await expect(readHabitGoals(owner.id)).resolves.toStrictEqual([habits]);
  });

  test("only says which goal has a part of another goal", async () => {
    const [full, other] = [await fullGoal(1), await fullGoal(1)];
    await addMember(other.owner, other.goalId, full.owner);

    const page = await readGoalPage(full.owner.id, full.goalId, {
      section: other.tasks,
      citing: false,
    });

    expect(page?.goal.id).toBe(full.goalId);
    expect(page?.section).toStrictEqual({
      kind: "missing",
      movedTo: other.goalId,
    });
  });

  test("sends nothing for a malformed id", async () => {
    const { id } = await testUser();

    const statements = await statementsOf(() =>
      expect(
        readGoalPage(id, "nowhere", { section: "overview", citing: false }),
      ).resolves.toBeUndefined(),
    );

    expect(statements).toStrictEqual([]);
  });
});

describe("the read of an item's page", () => {
  test("counts how many times each day has, by the person's clock", async () => {
    const { owner, goal, stretch } = await morningTasks();
    const { id } = stretch;
    await saveTimeZone(owner.id, "Asia/Tokyo");
    await checkOffAt(
      owner,
      goal,
      taskIdentity(stretch),
      ...["2026-04-01T14:59:00Z", "2026-04-01T15:00:00Z", "2026-04-02T03:00:00Z"].map((at) => ({
        at: new Date(at),
        timeZone: "Asia/Tokyo",
      })),
    );

    const page = await readGoalPage(owner.id, goal.id, { section: id, citing: false });

    expect(page?.section).toMatchObject({
      kind: "item",
      passage: { type: "habit" },
      item: { id, text: stretch.text },
      history: {
        checkOffs: [
          { date: "2026-04-01", times: 1 },
          { date: "2026-04-02", times: 2 },
        ],
        totals: [],
      },
    });
  });

  test("has every day of a tally, and the last seven for its card", async () => {
    const owner = await testUser();
    const { id: goalId } = await testData(owner).goal("Fox den");
    const { tally } = await counts(owner.id, goalId);
    await getDb()
      .insert(tallyDays)
      .values({ goalId, taskId: tally, localDate: "2026-01-05", total: "2" });

    const page = await readGoalPage(owner.id, goalId, { section: tally, citing: false });

    expect(page?.section).toMatchObject({
      kind: "item",
      history: {
        checkOffs: [],
        totals: [{ date: "2026-01-05", total: "2.000000" }, { total: "5.000000" }],
      },
      tallies: { tallies: [{ id: tally, sum: "7.000000", days: [{ total: "5.000000" }] }] },
    });
  });
});

describe("the read of a goal", () => {
  test("her goal is found by its id in capitals", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal("Low-poly fox");

    await expect(getGoal(her.id, goal.id.toUpperCase())).resolves.toStrictEqual(goal);
  });
});
