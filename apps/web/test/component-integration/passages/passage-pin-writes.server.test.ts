// What a passage's pin change sends to the database, and what it saves when
// its member is removed, or another pin changes, while it waits.
import { describe, expect, test } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import {
  pinPassage,
  placePinnedPassage,
} from "@/server/db/features/passages/passage-pin-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  lockGrimoire,
  writeOnceRemoved,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import {
  readPassageSummaries,
  readPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { statementsOf } from "../../support/test-database/statement-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

const MANY_PASSAGES = 8;

async function pinnedIds(
  user: User,
  questId: GrimoireId,
): Promise<PassageId[]> {
  const folio = await readPassageSummaries(user.id, questId);
  return folio?.pins.map(({ id }) => id) ?? [];
}

interface PinnedPassages {
  readonly owner: User;
  readonly questId: GrimoireId;
  readonly first: PassageId;
  readonly last: PassageId;
}

// A quest with count more lists than it starts with, all of them pinned.
async function pinnedPassages(count: number): Promise<PinnedPassages> {
  const owner = await testUser();
  const { id: questId } = await testData(owner).quest();
  await Promise.all(
    Array.from({ length: count }, (_, index) =>
      savePassage(owner.id, questId, { name: `List ${index}`, type: "task" }),
    ),
  );
  const passages = await readPassages(owner.id, questId);
  await Promise.all(
    passages.map(({ id }) => pinPassage(owner.id, questId, id, true)),
  );
  const pinned = await pinnedIds(owner, questId);
  const [first] = pinned;
  const last = pinned.at(-1);
  requireTestCondition(
    first !== undefined && last !== undefined && pinned.length === count + 2,
    "Every list is pinned",
  );
  return { owner, questId, first, last };
}

describe("a passage pin change", () => {
  test.each([0, MANY_PASSAGES])(
    "locks, then writes once, with %d more passages",
    async (count) => {
      const { owner, questId, first, last } = await pinnedPassages(count);

      await expect(
        statementsOf(() =>
          placePinnedPassage(owner.id, questId, {
            listId: last,
            target: first,
          }),
        ),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => pinPassage(owner.id, questId, first, false)),
      ).resolves.toHaveLength(2);
      await expect(
        statementsOf(() => pinPassage(owner.id, questId, first, true)),
      ).resolves.toHaveLength(2);

      const pinned = await pinnedIds(owner, questId);

      expect(pinned).toHaveLength(count + 2);
      expect([pinned[0], pinned.at(-1)]).toStrictEqual([last, first]);
    },
  );

  test("a move that waits for an unpin doesn't use the pin it removed", async () => {
    const { owner, questId, first, last } = await pinnedPassages(1);
    const [, second] = await pinnedIds(owner, questId);
    requireTestCondition(second !== undefined, "Three lists are pinned");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, questId);
          await startWrites();
        },
        () => pinPassage(owner.id, questId, first, false),
        () =>
          placePinnedPassage(owner.id, questId, {
            listId: last,
            target: first,
          }),
        () =>
          placePinnedPassage(owner.id, questId, {
            listId: last,
            target: second,
          }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "saved" },
      { status: "fulfilled", value: "missing" },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(pinnedIds(owner, questId)).resolves.toStrictEqual([
      last,
      second,
    ]);
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { owner, questId, first, last } = await pinnedPassages(0);
    const member = await testUser();
    await addMember(owner, questId, member);

    await expect(
      writeOnceRemoved(member.id, questId, () =>
        placePinnedPassage(member.id, questId, { listId: last, target: first }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);

    await addMember(owner, questId, member);

    // This pin is last already, so the move has nothing to write.
    await expect(
      writeOnceRemoved(member.id, questId, () =>
        placePinnedPassage(member.id, questId, { listId: last }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(pinnedIds(owner, questId)).resolves.toStrictEqual([
      first,
      last,
    ]);
  });
});
