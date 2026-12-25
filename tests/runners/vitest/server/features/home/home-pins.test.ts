import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readHomePins } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeHomePins } from "@/server/features/home/home-pin-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { pinRows } from "@/util/features/passages/passage-pin-layout.ts";

describe("the pins on Home", () => {
  test("nothing starts pinned", async () => {
    const { her } = await twoUsers();

    await expect(readHomePins(her.id)).resolves.toStrictEqual([]);
  });

  test("pins, unpins and moves only the user's own sections", async () => {
    const { her, other } = await twoUsers();
    function read(): ReturnType<typeof readHomePins> {
      return readHomePins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeHomePinAction({ kind: "pin", id: "vitals", pinned: true }),
      ),
    ).resolves.toBe(true);
    await expect(
      changeHomePinAction({ kind: "pin", id: "fight", pinned: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeHomePins(her.id, { kind: "pin", id: "vitals", pinned: true }),
    ).resolves.toBe("unchanged");
    await expect(
      changeHomePinAction({ kind: "pin", id: "vitals", pinned: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeHomePinAction({ kind: "pin", id: "recurring", pinned: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeHomePinAction({
        kind: "move",
        id: "recurring",
        target: "fight",
        edge: "above",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });

    expect(pinRows(await read())).toStrictEqual([["recurring"], ["fight"]]);
    await expect(readHomePins(other.id)).resolves.toStrictEqual([]);
  });

  test("a change leaves the user's other reads kept, and a change to the account expires the pins", async () => {
    const { her } = await twoUsers();

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(her.id),
        () =>
          changeHomePins(her.id, { kind: "pin", id: "vitals", pinned: true }),
      ),
    ).resolves.toBe(false);
    await expect(
      doesWriteExpireRead(
        () => readHomePins(her.id),
        () => saveTimeZone(her.id, "Asia/Tokyo"),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["vitals"]]);
  });

  test("pinning a section that is already pinned refreshes the user's pins", async () => {
    const { her } = await twoUsers();
    const pin = { kind: "pin", id: "vitals", pinned: true } as const;
    await expect(changeHomePins(her.id, pin)).resolves.toBe("saved");

    await expect(
      doesWriteExpireRead(
        () => readHomePins(her.id),
        () => changeHomePins(her.id, pin),
      ),
    ).resolves.toBe(true);
  });

  test("a pin that this build can't read leaves the others", async () => {
    const { her } = await twoUsers();
    await getDb()
      .update(users)
      .set({
        homePins: sql`${JSON.stringify([
          { id: "vitals", row: null },
          { id: "attic", row: null },
        ])}::jsonb`,
      })
      .where(eq(users.id, her.id));

    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["vitals"]]);

    await changeHomePins(her.id, { kind: "pin", id: "fight", pinned: true });

    expect(pinRows(await readHomePins(her.id))).toStrictEqual([
      ["vitals", "fight"],
    ]);
  });

  test("a change that names no section of Home is refused", async () => {
    const { her } = await twoUsers();

    await expect(
      changeHomePinAction({ kind: "pin", id: "attic", pinned: true }),
    ).resolves.toStrictEqual({ kind: "problem", text: HOME_COPY.pinFailed });
    await expect(readHomePins(her.id)).resolves.toStrictEqual([]);
  });
});
