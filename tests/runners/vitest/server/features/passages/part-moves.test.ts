import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { sharedEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { inTurn, lockGoal } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { addInvitee, addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readEssayOutline,
  readMoveGoals,
  readPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { bookBib, zoteroGoal, zoteroPassageOf } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { addEssay, moveEssay } from "@/server/features/essays/essay-settings-writes.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { moveZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { twoGoals } from "./two-goals-test-kit.ts";

async function essayToMove(): Promise<{
  readonly owner: User;
  readonly origin: Goal;
  readonly destination: Goal;
  readonly essay: EssayAddress;
}> {
  const { owner, origin, destination } = await twoGoals();
  const essay = await testEssay(owner.id, origin.id, "Night trains");
  return { owner, origin, destination, essay };
}

async function lastIn(owner: User, goalId: GoalId): Promise<string | undefined> {
  return (await readPassages(owner.id, goalId)).at(-1)?.id;
}

describe("the goals that something can move to", () => {
  test("are the Active ones and the current one, newest first, and another person's new essay expires them", async () => {
    const { owner, origin, destination } = await twoGoals();
    const member = await testUser();
    await addMember(owner, origin.id, member);
    await changeGoalStatus(owner.id, origin.id, "deleted");

    async function choicesFrom(current: Goal): Promise<string[]> {
      const choices = await readMoveGoals(owner.id, current.id);
      return choices.map(({ name }) => name);
    }

    await expect(choicesFrom(destination)).resolves.toStrictEqual([destination.name]);
    await expect(choicesFrom(origin)).resolves.toStrictEqual([destination.name, origin.name]);

    await changeGoalStatus(owner.id, origin.id, "active");

    await expect(
      doesWriteExpireRead(
        () => readMoveGoals(owner.id, destination.id),
        () => addEssay(member.id, origin.id, { name: "Visas" }),
      ),
    ).resolves.toBe(true);
  });
});

describe("moving an essay to another goal", () => {
  test("both goals must be open and the destination must be Active", async () => {
    const { owner, origin, destination, essay } = await essayToMove();
    const member = await testUser();
    await addMember(owner, origin.id, member);
    await addInvitee(owner, destination.id, member);

    await expect(moveEssay(member.id, essay, destination.id)).resolves.toStrictEqual({
      kind: "missing",
    });

    await changeGoalStatus(owner.id, destination.id, "deleted");

    await expect(moveEssay(owner.id, essay, destination.id)).resolves.toStrictEqual({
      kind: "missing",
    });
    await expect(moveEssay(owner.id, essay, origin.id)).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(lastIn(owner, origin.id)).resolves.toBe(essay.essayId);
  });

  test("is refused when that goal has an essay with its name", async () => {
    const { owner, origin, destination, essay } = await essayToMove();
    await testEssay(owner.id, destination.id, "NIGHT TRAINS");

    await expect(moveEssay(owner.id, essay, destination.id)).resolves.toStrictEqual({
      kind: "name-taken",
      goalName: destination.name,
      passageName: "NIGHT TRAINS",
    });
    await expect(lastIn(owner, origin.id)).resolves.toBe(essay.essayId);
  });

  test("puts it last and unpinned, with its text and what it earned", async () => {
    const { owner, address: essay } = await sharedEssay("The river rose a foot. ".repeat(30));
    const destination = await testData(owner).goal("Garden");
    await pinPassage(owner.id, essay.goalId, essay.essayId, true);
    const before = await readEssayOutline(owner.id, essay);

    expect(before.nodes).not.toHaveLength(0);

    async function eventGoals(): Promise<(string | null)[]> {
      const rows = await getDb()
        .select({ goalId: events.goalId })
        .from(events)
        .where(and(eq(events.userId, owner.id), eq(events.event, "writing")));
      return rows.map(({ goalId }) => goalId);
    }

    const written = await eventGoals();

    await expect(moveEssay(owner.id, essay, destination.id)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      readEssayOutline(owner.id, { goalId: destination.id, essayId: essay.essayId }),
    ).resolves.toStrictEqual(before);
    await expect(
      getDb().select().from(passages).where(eq(passages.id, essay.essayId)),
    ).resolves.toMatchObject([
      { goalId: destination.id, position: 3, pinnedPosition: null, pinnedRow: null },
    ]);
    await expect(eventGoals()).resolves.toStrictEqual(written.map(() => destination.id));
  });

  test("puts it in the first of two goals it is sent to at once", async () => {
    const { owner, origin, destination, essay } = await essayToMove();
    const other = await testData(owner).goal("Garden");

    await expect(
      inTurn(
        (tx) => lockGoal(tx, origin.id),
        () => moveEssay(owner.id, essay, destination.id),
        () => moveEssay(owner.id, essay, other.id),
      ),
    ).resolves.toMatchObject([{ value: { kind: "saved" } }, { value: { kind: "missing" } }]);
    await expect(lastIn(owner, destination.id)).resolves.toBe(essay.essayId);
  });
});

describe("moving a Zotero List to another goal", () => {
  test("takes its references along, but only to a goal of its owner", async () => {
    const owner = await testUser();
    const friend = await testUser();
    const zotero = await zoteroGoal(owner, { items: [{ bib: bookBib("Austen, Jane", "Emma") }] });
    const { goalId, passageId } = zotero;
    const own = await testData(owner).goal("Garden");
    const joined = await testData(friend).goal("Shared shelf");
    await addMember(friend, joined.id, owner);
    const { references } = await zoteroPassageOf(owner, zotero);
    function moveTo({ id: destination }: Goal): ReturnType<typeof moveZoteroPassage> {
      return moveZoteroPassage(owner.id, { goalId, passageId, destination });
    }

    await expect(moveTo(joined)).resolves.toStrictEqual({ kind: "missing" });
    await expect(
      moveEssay(owner.id, { goalId, essayId: passageId }, own.id),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(moveTo(own)).resolves.toStrictEqual({ kind: "saved" });

    const moved = await zoteroPassageOf(owner, { ...zotero, goalId: own.id });

    expect(references).toHaveLength(1);
    expect(moved.references).toStrictEqual(references);
  });
});
