import { describe, expect, test, vi } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { isGoalPageNotFound } from "#tests/runners/vitest/server/shared/missing-goal-test-kit.tsx";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { createGoal } from "#tests/shared/create-goal-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addRemovedMember, sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { readGoalPage } from "@/server/features/goals/goal-page-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { goalMetadata, goalRoute } from "@/web/features/goals/goal-route.tsx";
import { headerBreadcrumbs } from "@/web/features/site/header-breadcrumbs.ts";

vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import("#tests/runners/vitest/shared/router-test-kit.ts");
  return { ...(await importOriginal()), useRouter };
});
vi.mock(import("@/server/features/goals/goal-page-reads.ts"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    readGoalPage: vi.fn(original.readGoalPage),
  };
});

// The account, whether its goals need a review, and the page.
const PAGE_STATEMENTS = 3;

type Query = Readonly<Record<string, string>>;
type Users = Awaited<ReturnType<typeof twoUsers>>;

interface Address {
  readonly part?: string;
  readonly query?: Query;
}

interface OpenGoal {
  readonly user: User;
  readonly goalId: GoalId;
  readonly task: string;
  readonly essay: string;
  readonly paragraph: string;
}

async function openGoal(): Promise<OpenGoal> {
  const { her, herData } = await twoUsers();
  const goal = await herData.goal("Fox den");
  const { id: goalId } = goal;
  const task = await herData.task(goal, "Sweep the den");
  const address = await testEssay(her.id, goalId, "Rivers");
  const paragraph = savedParagraph(
    await saveParagraph(her.id, address, {
      place: { kind: "end" },
      text: "Water rose.",
    }),
  );
  return {
    user: her,
    goalId,
    task: task.id,
    essay: address.essayId,
    paragraph: paragraph.id,
  };
}

async function pageHtml(goalId: string, part?: string, query: Query = {}): Promise<string> {
  return siteHtml(await goalRoute({ goalId, ...(part !== undefined && { part }), query }));
}

async function readsOf(work: () => Promise<unknown>): Promise<unknown[][]> {
  vi.mocked(readGoalPage).mockClear();
  await work();
  return vi.mocked(readGoalPage).mock.calls.map((each) => [...each]);
}

const ADDRESSES: [string, (open: OpenGoal) => Address][] = [
  ["Overview", (): Address => ({})],
  ["Members", (): Address => ({ part: "members" })],
  ["History", (): Address => ({ part: "history" })],
  ["an item", ({ task }: OpenGoal): Address => ({ part: task })],
  ["an essay", ({ essay }: OpenGoal): Address => ({ part: essay })],
  [
    "a paragraph's editor",
    ({ essay, paragraph }: OpenGoal): Address => ({ part: essay, query: { paragraph } }),
  ],
  [
    "a new paragraph's editor",
    ({ essay, paragraph }: OpenGoal): Address => ({
      part: essay,
      query: { paragraph: "new", after: paragraph },
    }),
  ],
  [
    "an essay's export",
    ({ essay, paragraph }: OpenGoal): Address => ({
      part: essay,
      query: { paragraph, export: "1" },
    }),
  ],
];

describe("a goal's page and its header", () => {
  test.for(ADDRESSES)("ask for %s with the same arguments", async ([, addressIn]) => {
    const open = await openGoal();
    const { goalId } = open;
    const { part, query = {} } = addressIn(open);
    const path = ["goals", goalId, ...(part === undefined ? [] : [part])];

    const pageReads = await readsOf(() => pageHtml(goalId, part, query));
    const headerReads = await readsOf(() => headerBreadcrumbs(open.user, path, query));

    const titleReads = await readsOf(() =>
      goalMetadata({ goalId, ...(part !== undefined && { part }), query }),
    );

    expect(pageReads).toHaveLength(1);
    expect(headerReads).toStrictEqual(pageReads);
    expect(titleReads).toStrictEqual(pageReads);
    await expect(statementsOf(() => pageHtml(goalId, part, query))).resolves.toHaveLength(
      PAGE_STATEMENTS,
    );
    await expect(
      statementsOf(() => headerBreadcrumbs(open.user, path, query)),
    ).resolves.toHaveLength(1);
  });

  test("a link to a missing passage opens Overview, with one more statement", async () => {
    const { user, goalId } = await openGoal();
    const part = crypto.randomUUID();

    const pageReads = await readsOf(() => pageHtml(goalId, part));
    const headerReads = await readsOf(() => headerBreadcrumbs(user, ["goals", goalId, part]));

    expect(pageReads).toHaveLength(2);
    expect(headerReads).toStrictEqual(pageReads.slice(0, 1));
    await expect(statementsOf(() => pageHtml(goalId, part))).resolves.toHaveLength(
      PAGE_STATEMENTS + 1,
    );
    await expect(pageHtml(goalId, part)).resolves.toBe(await pageHtml(goalId));
  });
});

async function titleOf(goalId: string, part?: string): Promise<unknown> {
  const { title } = await goalMetadata({
    goalId,
    ...(part !== undefined && { part }),
    query: {},
  });
  return title;
}

describe("the address that a collection had as a page of its own", () => {
  test.for(["tasks", "habits", "tallies"] as const)(
    "leads a member from the goal's %s to the goal",
    async (collection) => {
      const { owner, member, goal } = await sharedGoal("Fox den");
      const { id } = (await startingPassages(owner.id, goal.id))[collection];
      await signIn(member);

      await expect(redirectOf(() => pageHtml(goal.id, id))).resolves.toBe(goalPath(goal.id));
      await expect(redirectOf(() => titleOf(goal.id, id))).resolves.toBe(goalPath(goal.id));
    },
  );
});

describe("an address that something moved from", () => {
  test("an item's address inside its old goal leads to its new goal", async () => {
    const { her, herData } = await twoUsers();
    const from = await herData.goal("Fox den");
    const to = await herData.goal("Badger sett");
    const task = await herData.task(from, "Sweep the den");
    const { tasks } = await startingPassages(her.id, from.id);
    const there = await startingPassages(her.id, to.id);
    await writePassageContents(her.id, from.id, tasks.id, {
      kind: "move",
      id: task.id,
      destination: there.tasks.id,
      destinationGoal: to.id,
    });

    await expect(redirectOf(() => pageHtml(from.id, task.id))).resolves.toBe(
      goalPath(to.id, task.id),
    );
  });

  test("an address with the part in its query leads to the part", async () => {
    const { goalId, essay } = await openGoal();

    await expect(
      redirectOf(() => pageHtml(goalId, undefined, { section: essay, export: "1" })),
    ).resolves.toBe(`${goalPath(goalId, PASSAGE_ID.parse(essay))}?export=1`);
  });

  test("another person's item stays hidden", async () => {
    const { herData, otherData } = await twoUsers();
    const { id } = await herData.goal("Fox den");
    const theirs = await otherData.goal("Private den");
    const task = await otherData.task(theirs, "Hide the key");

    await expect(pageHtml(id, task.id)).resolves.toBe(await pageHtml(id));
  });
});

describe("goal page", () => {
  test("the title names the goal, the item it shows, History or Members", async () => {
    const { herData } = await twoUsers();
    const goal = await herData.goal("Fox den");
    const { id } = goal;
    const task = await herData.task(goal, "Sweep the den");

    await expect(titleOf(id, task.id)).resolves.toBe(
      t("site.pageTitle", { page: "Sweep the den" }),
    );
    await expect(titleOf(id)).resolves.toBe(t("site.pageTitle", { page: "Fox den" }));
    await expect(titleOf(id, "history")).resolves.toBe(
      t("site.pageTitle", { page: t("goalHistory.title") }),
    );
    await expect(titleOf(id, "members")).resolves.toBe(
      t("site.pageTitle", { page: t("goalMembers.heading") }),
    );
  });

  test("the goal's motivation appears on Overview", async () => {
    const { her } = await twoUsers();
    const motivation = "Learn more about foxes";
    const goal = await createGoal(her.id, GOAL_NAME.parse("Own fox"), {
      motivation,
    });

    const html = await pageHtml(goal.id);

    expect(html).toContain(motivation);
  });
});

describe("opening a goal", () => {
  test.for([
    {
      name: "an unknown goal",
      idFor: (): Promise<string> => Promise.resolve(crypto.randomUUID()),
    },
    {
      name: "another user's goal",
      idFor: async ({ otherData }: Users): Promise<string> =>
        (await otherData.goal("Private den")).id,
    },
    {
      name: "a goal that the user was removed from",
      idFor: async ({ her, other, otherData }: Users): Promise<string> => {
        const { id } = await otherData.goal("Private den");
        await addRemovedMember(other, id, her);
        return id;
      },
    },
  ])("$name is not found", async ({ idFor }) => {
    const id = await idFor(await twoUsers());

    await expect(isGoalPageNotFound(id)).resolves.toBe(true);
    await expect(titleOf(id)).resolves.toBe(
      t("site.pageTitle", { page: t("problems.notFoundHeading") }),
    );
  });
});
