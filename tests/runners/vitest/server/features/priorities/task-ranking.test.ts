import { describe, expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { RankedTask } from "@/domain/features/priorities/priority-pair.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { readPriorities } from "@/server/features/priorities/priority-reads.ts";
import { ratePair } from "@/server/features/priorities/priority-writes.ts";
import { NEW_PRIORITY } from "@/shared/constants/priorities.ts";

async function rankingOf(user: User): Promise<readonly RankedTask[]> {
  return (await readPriorities(user.id)).ranking;
}

async function rankedTexts(user: User): Promise<readonly string[]> {
  return (await rankingOf(user)).map(({ text }) => text);
}

async function prefer(user: User, winner: Task, loser: Task): Promise<void> {
  const outcome = await ratePair(user.id, {
    first: winner.id,
    second: loser.id,
    result: "win",
  });
  requireTestCondition(outcome === "saved", "The result was not saved");
}

async function checkOff(
  user: User,
  grimoire: Grimoire,
  { id }: Task,
): Promise<void> {
  const { tasks } = await startingPassages(user.id, grimoire.id);
  const { kind } = await writePassageContents(user.id, grimoire.id, tasks.id, {
    kind: "check",
    id,
    checkedOff: true,
  });
  requireTestCondition(kind === "saved", "The check-off was not saved");
}

describe("the ranking of tasks", () => {
  test("lists every grimoire's tasks by rating, with the ones not compared yet in their own order", async () => {
    const user = await testUser();
    const data = testData(user);
    const [home, work] = [await data.grimoire(), await data.grimoire()];
    const fern = await data.task(home, "Water the fern");
    await data.task(home, "Feed the fox");
    await data.task(home, "Sweep the den", "daily");
    const essay = await data.task(work, "Outline the essay");

    await expect(rankedTexts(user)).resolves.toStrictEqual([
      "Water the fern",
      "Feed the fox",
      "Sweep the den",
      "Outline the essay",
    ]);

    await prefer(user, essay, fern);

    await expect(rankedTexts(user)).resolves.toStrictEqual([
      "Outline the essay",
      "Feed the fox",
      "Sweep the den",
      "Water the fern",
    ]);
  });

  test("gives each task its newest rating and volatility", async () => {
    const user = await testUser();
    const data = testData(user);
    const grimoire = await data.grimoire();
    const fern = await data.task(grimoire, "Water the fern");
    const fox = await data.task(grimoire, "Feed the fox");
    const { rating, volatility } = NEW_PRIORITY;

    await expect(rankingOf(user)).resolves.toMatchObject([
      { id: fern.id, rating, volatility },
      { id: fox.id, rating, volatility },
    ]);

    await prefer(user, fox, fern);
    const [first] = await rankingOf(user);
    await prefer(user, fox, fern);
    const [second, last] = await rankingOf(user);

    expect(first).toMatchObject({ id: fox.id });
    expect(first?.rating).toBeGreaterThan(rating);
    expect(first?.volatility).not.toBe(volatility);
    expect(second?.rating).toBeGreaterThan(
      first?.rating ?? Number.POSITIVE_INFINITY,
    );
    expect(last?.rating).toBeLessThan(rating);
  });

  test("uses only the reader's own answers", async () => {
    const [user, other] = [await testUser(), await testUser()];
    const data = testData(user);
    const grimoire = await data.grimoire();
    await data.task(grimoire, "Water the fern");
    const theirs = await testData(other).grimoire();
    const one = await testData(other).task(theirs, "Mow the lawn");
    const two = await testData(other).task(theirs, "Paint the fence");
    await prefer(other, two, one);

    await expect(rankingOf(user)).resolves.toMatchObject([
      { text: "Water the fern", rating: NEW_PRIORITY.rating },
    ]);
  });

  test("drops a one-off task that is checked off, and keeps a recurring one with its check mark", async () => {
    const user = await testUser();
    const data = testData(user);
    const grimoire = await data.grimoire();
    const fern = await data.task(grimoire, "Water the fern");
    const den = await data.task(grimoire, "Sweep the den", "daily");
    await checkOff(user, grimoire, fern);

    await expect(rankingOf(user)).resolves.toMatchObject([
      { id: den.id, checkedOff: false },
    ]);

    await checkOff(user, grimoire, den);

    await expect(rankingOf(user)).resolves.toMatchObject([
      { id: den.id, checkedOff: true },
    ]);
  });

  test("leaves out the tasks of a deleted grimoire", async () => {
    const user = await testUser();
    const data = testData(user);
    const grimoire = await data.grimoire();
    await data.task(grimoire, "Water the fern");
    await changeGrimoireStatus(user.id, grimoire.id, "deleted");

    await expect(rankingOf(user)).resolves.toStrictEqual([]);
  });
});
