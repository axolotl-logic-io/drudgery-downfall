// Home's pins, on the server: which Home
// sections the user pinned, in what order and rows. Nothing starts pinned.
// A change belongs to the user alone and expires the read of their pins, not
// their other reads.

import { describe, expect, test } from "vitest";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { saveTimeZone } from "@/server/db/features/accounts/users-writes.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { changeHomePins } from "@/server/db/features/home/home-pin-writes.ts";
import { pinRows } from "@/shared/rules/passages/passage-pin-layout.ts";
import { readHomePins } from "../../support/test-database/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("use_case_home_pins", () => {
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
      changeHomePinAction({ kind: "pin", id: "activities", pinned: true }),
    ).resolves.toStrictEqual({ ok: true });
    await expect(
      changeHomePins(her.id, { kind: "pin", id: "vitals", pinned: true }),
    ).resolves.toBe("unchanged");
    await expect(
      changeHomePinAction({ kind: "pin", id: "vitals", pinned: false }),
    ).resolves.toStrictEqual({ ok: true });
    await expect(
      changeHomePinAction({ kind: "pin", id: "daily", pinned: true }),
    ).resolves.toStrictEqual({ ok: true });
    await expect(
      changeHomePinAction({
        kind: "move",
        id: "daily",
        target: "activities",
        edge: "above",
      }),
    ).resolves.toStrictEqual({ ok: true });

    expect(pinRows(await read())).toStrictEqual([["daily"], ["activities"]]);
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

  test("refuses a section Home doesn't have, and an edge with no target", async () => {
    const { her } = await twoUsers();

    await expect(
      changeHomePinAction({ kind: "pin", id: "yearly", pinned: true }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(
      changeHomePinAction({ kind: "move", id: "daily", edge: "left" }),
    ).resolves.toStrictEqual({ ok: false });
    await expect(readHomePins(her.id)).resolves.toStrictEqual([]);
  });
});
