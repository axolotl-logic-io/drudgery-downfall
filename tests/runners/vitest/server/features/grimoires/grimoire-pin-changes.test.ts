// What a pin change sends to the database, and what it saves when another
// change to the same pins runs beside it.
import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  inTurn,
  lockAccount,
  writeOnceRemoved,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addMember,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import {
  pinGrimoire,
  placeGrimoirePin,
  setGrimoirePinPassages,
} from "@/server/features/grimoires/grimoire-pin-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";

// The statements of a pin change.
const LOCK_READ_WRITE = 3;
const THREE_PINS = 3;
const MANY_PINS = 8;

async function pinnedIds(user: User): Promise<GrimoireId[]> {
  const pins = await getDb()
    .select({ id: grimoirePins.grimoireId })
    .from(grimoirePins)
    .where(eq(grimoirePins.userId, user.id))
    .orderBy(asc(grimoirePins.position));
  return pins.map(({ id }) => GRIMOIRE_ID.parse(id));
}

// A user and count grimoires of theirs, pinned at once, in their pinned order.
async function pinnedGrimoires(
  count: number,
): Promise<{ readonly user: User; readonly ids: readonly GrimoireId[] }> {
  const user = await testUser();
  const data = testData(user);
  const made = await Promise.all(
    Array.from({ length: count }, () => data.grimoire()),
  );
  await Promise.all(made.map(({ id }) => pinGrimoire(user.id, id, true)));
  return { user, ids: await pinnedIds(user) };
}

describe("a grimoire pin change", () => {
  test.for([2, MANY_PINS])(
    "locks, reads, then writes once, with %d pins",
    async (count) => {
      const { user, ids } = await pinnedGrimoires(count);
      const [first] = ids;
      const last = ids.at(-1);
      requireTestCondition(
        first !== undefined && last !== undefined,
        "Grimoires are pinned",
      );
      const passages = await readPassages(user.id, first);
      const chosen = passages.map(({ id }) => id);

      await expect(
        statementsOf(() =>
          placeGrimoirePin(user.id, { grimoireId: last, target: first }),
        ),
      ).resolves.toHaveLength(LOCK_READ_WRITE);
      await expect(
        statementsOf(() => setGrimoirePinPassages(user.id, first, chosen)),
      ).resolves.toHaveLength(LOCK_READ_WRITE);
      await expect(
        statementsOf(() => pinGrimoire(user.id, first, false)),
      ).resolves.toHaveLength(LOCK_READ_WRITE);
      await expect(
        statementsOf(() => pinGrimoire(user.id, first, true)),
      ).resolves.toHaveLength(LOCK_READ_WRITE);
      await expect(pinnedIds(user)).resolves.toStrictEqual([
        last,
        ...ids.slice(1, -1),
        first,
      ]);
    },
  );

  test("pins made at once each take a place of their own", async () => {
    const { user, ids } = await pinnedGrimoires(MANY_PINS);
    const rows = await getDb()
      .select({ position: grimoirePins.position })
      .from(grimoirePins)
      .where(eq(grimoirePins.userId, user.id));

    expect(ids).toHaveLength(MANY_PINS);
    expect(new Set(rows.map(({ position }) => position)).size).toBe(MANY_PINS);
  });

  test("a move that waits for an unpin doesn't use the pin it removed", async () => {
    const { user, ids } = await pinnedGrimoires(THREE_PINS);
    const [first, second, third] = ids;
    requireTestCondition(
      first !== undefined && second !== undefined && third !== undefined,
      "Grimoires are pinned",
    );

    await expect(
      inTurn(
        (tx) => lockAccount(tx, user.id),
        () => pinGrimoire(user.id, first, false),
        () => placeGrimoirePin(user.id, { grimoireId: third, target: first }),
        () => placeGrimoirePin(user.id, { grimoireId: third, target: second }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: "saved" },
      { status: "fulfilled", value: "missing" },
      { status: "fulfilled", value: "saved" },
    ]);
    await expect(pinnedIds(user)).resolves.toStrictEqual([third, second]);
  });

  test("a member removed while their change waits changes no pin", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const member = await testUser();
    await addMember(owner, first.id, member);
    await addMember(owner, second.id, member);
    await pinGrimoire(member.id, first.id, true);
    await pinGrimoire(member.id, second.id, true);

    await expect(
      writeOnceRemoved(member.id, first.id, () =>
        placeGrimoirePin(member.id, {
          grimoireId: second.id,
          target: first.id,
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);

    await addMember(owner, first.id, member);

    await expect(pinnedIds(member)).resolves.toStrictEqual([
      first.id,
      second.id,
    ]);

    // This pin is last already, so the move has nothing to write.
    await expect(
      writeOnceRemoved(member.id, second.id, () =>
        placeGrimoirePin(member.id, { grimoireId: second.id }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
    await expect(
      writeOnceRemoved(member.id, first.id, () =>
        setGrimoirePinPassages(member.id, first.id, []),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: "missing" }]);
  });
});
