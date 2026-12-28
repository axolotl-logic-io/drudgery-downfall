import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { ratePairAction } from "@/actions/features/priorities/priority-actions.ts";
import PrioritiesPage, { generateMetadata } from "@/app/priorities/page.tsx";
import { Priorities } from "@/client/features/priorities/priorities.tsx";
import { PageNotFound } from "@/client/features/site/page-not-found.tsx";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { setPrioritize } from "@/server/features/priorities/prioritize-flag-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

async function twoTasks(user: User): Promise<readonly [Task, Task]> {
  const grimoire = await testData(user).grimoire();
  const first = await testData(user).task(grimoire, "Water the fern");
  const second = await testData(user).task(grimoire, "Feed the fox");
  return [first, second];
}

function secondWins([first, second]: readonly [Task, Task]): unknown {
  return { kind: "task", first: first.id, second: second.id, result: "loss" };
}

async function savedMatches(user: UserId): Promise<number> {
  return await getDb().$count(
    priorityMatches,
    eq(priorityMatches.userId, user),
  );
}

async function taskOrder(user: UserId): Promise<readonly string[]> {
  return (await readHome(user)).order;
}

describe("the Prioritize flag", () => {
  test("is off for an account until someone turns it on", async () => {
    const user = await testUser();

    expect(user.isPrioritizeOn).toBe(false);
    await expect(setPrioritize(user.id, false)).resolves.toBe("unchanged");
    await expect(setPrioritize(user.id, true)).resolves.toBe("changed");
  });

  test("decides whether the page is there", async () => {
    const user = await testUser();
    signInAs(user);

    expect((await PrioritiesPage()).type).toBe(PageNotFound);
    expect((await generateMetadata()).title).not.toContain(
      t("priorities.heading"),
    );

    signInAs({ ...user, isPrioritizeOn: true });

    expect((await PrioritiesPage()).type).toBe(Priorities);
    expect((await generateMetadata()).title).toContain(t("priorities.heading"));
  });

  test("decides whether a result is saved", async () => {
    const user = await testUser();
    const request = secondWins(await twoTasks(user));
    signInAs(user);

    await expect(ratePairAction(request)).resolves.toStrictEqual({
      kind: "problem",
      text: t("priorities.failed"),
    });
    await expect(savedMatches(user.id)).resolves.toBe(0);

    signInAs({ ...user, isPrioritizeOn: true });

    await expect(ratePairAction(request)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(savedMatches(user.id)).resolves.toBe(2);
  });

  test("decides whether saved ratings order the tasks, and keeps them while off", async () => {
    const user = await testUser();
    const tasks = await twoTasks(user);
    const unrated = await taskOrder(user.id);
    const loser = tasks.find(({ id }) => id === unrated[0]);
    const winner = tasks.find(({ id }) => id === unrated[1]);
    if (loser === undefined || winner === undefined) {
      throw new Error("Home didn't list both tasks");
    }
    await setPrioritize(user.id, true);
    signInAs({ ...user, isPrioritizeOn: true });
    await ratePairAction(secondWins([loser, winner]));

    await expect(taskOrder(user.id)).resolves.toStrictEqual([
      winner.id,
      loser.id,
    ]);

    await setPrioritize(user.id, false);

    await expect(taskOrder(user.id)).resolves.toStrictEqual(unrated);

    await setPrioritize(user.id, true);

    await expect(taskOrder(user.id)).resolves.toStrictEqual([
      winner.id,
      loser.id,
    ]);
  });
});
