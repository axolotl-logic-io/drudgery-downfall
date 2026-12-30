import { and, eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { readInbox } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  ratePairAction,
  setPrioritizeAction,
} from "@/actions/features/priorities/priority-actions.ts";
import PrioritiesPage, { generateMetadata } from "@/app/priorities/page.tsx";
import type { User } from "@/domain/features/accounts/user.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { setPrioritize } from "@/server/features/priorities/prioritize-flag-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { priorityMatches } from "@/server/shared/db/tables/priority-matches.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { Priorities } from "@/web/features/priorities/priorities.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

vi.mock(
  import("@/server/features/accounts/current-user.ts"),
  () => import("#tests/runners/vitest/shared/current-user-test-kit.ts"),
);

async function twoTasks(user: User): Promise<GrimoireId> {
  const grimoire = await testData(user).grimoire();
  await testData(user).task(grimoire, "Water the fern");
  await testData(user).task(grimoire, "Feed the fox");
  return grimoire.id;
}

async function inbox(user: UserId): Promise<readonly TaskId[]> {
  return (await readInbox(user)).map(({ id }) => id);
}

async function passageOrder(user: UserId, grimoire: GrimoireId): Promise<readonly TaskId[]> {
  const { tasks } = await startingPassages(user, grimoire);
  return (await readTasksNow(user, grimoire, tasks.id)).map(({ id }) => id);
}

/** A result in which the Inbox's last task beats its first. */
async function lastWins(user: UserId): Promise<unknown> {
  const tasks = await inbox(user);
  return {
    first: tasks.at(0),
    second: tasks.at(-1),
    result: "loss",
  };
}

async function savedMatches(user: UserId): Promise<number> {
  return await getDb().$count(priorityMatches, eq(priorityMatches.userId, user));
}

async function isOnFor(user: UserId): Promise<boolean> {
  return (await getDb().$count(users, and(eq(users.id, user), users.isPrioritizeOn))) > 0;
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
    expect((await generateMetadata()).title).not.toContain(t("priorities.heading"));

    signInAs({ ...user, isPrioritizeOn: true });

    expect((await PrioritiesPage()).type).toBe(Priorities);
    expect((await generateMetadata()).title).toContain(t("priorities.heading"));
  });

  test("decides whether a result is saved", async () => {
    const user = await testUser();
    await twoTasks(user);
    const request = await lastWins(user.id);
    signInAs(user);

    await expect(ratePairAction(sentRequest(request))).resolves.toStrictEqual({
      kind: "problem",
      text: t("priorities.failed"),
    });
    await expect(savedMatches(user.id)).resolves.toBe(0);

    signInAs({ ...user, isPrioritizeOn: true });

    await expect(ratePairAction(sentRequest(request))).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(savedMatches(user.id)).resolves.toBe(2);
  });

  test("keeps the saved ratings while it is off", async () => {
    const user = await testUser();
    await twoTasks(user);
    await setPrioritize(user.id, true);
    signInAs({ ...user, isPrioritizeOn: true });
    await ratePairAction(sentRequest(await lastWins(user.id)));
    await setPrioritize(user.id, false);

    await expect(savedMatches(user.id)).resolves.toBe(2);
  });

  test("leaves the Inbox and a passage's tasks in their own order", async () => {
    const user = await testUser();
    const grimoire = await twoTasks(user);
    const usual = await passageOrder(user.id, grimoire);

    expect(usual).toHaveLength(2);
    await expect(inbox(user.id)).resolves.toStrictEqual(usual);

    await setPrioritize(user.id, true);
    signInAs({ ...user, isPrioritizeOn: true });
    await ratePairAction(sentRequest(await lastWins(user.id)));

    await expect(savedMatches(user.id)).resolves.toBe(2);
    await expect(passageOrder(user.id, grimoire)).resolves.toStrictEqual(usual);
    await expect(inbox(user.id)).resolves.toStrictEqual(usual);
  });
});

describe(setPrioritizeAction, () => {
  test("saves the signed-in person's choice, and no one else's", async () => {
    const [user, other] = [await testUser(), await testUser()];
    signInAs(user);

    await expect(setPrioritizeAction(true)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(isOnFor(user.id)).resolves.toBe(true);
    await expect(isOnFor(other.id)).resolves.toBe(false);

    await setPrioritizeAction(false);

    await expect(isOnFor(user.id)).resolves.toBe(false);
  });

  test("changes nothing when the browser sends something else", async () => {
    const user = await testUser();
    signInAs(user);

    await expect(Reflect.apply(setPrioritizeAction, undefined, ["true"])).resolves.toStrictEqual({
      kind: "problem",
      text: t("priorities.switchFailed"),
    });
    await expect(isOnFor(user.id)).resolves.toBe(false);
  });
});
