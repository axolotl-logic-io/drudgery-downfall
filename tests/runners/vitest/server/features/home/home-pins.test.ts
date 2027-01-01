import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readHomePins } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import { HOME_PAGE } from "@/server/features/pins/widget-pins.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { pinRows } from "@/shared/features/passages/passage-pin-layout.ts";

describe("the pins on Home", () => {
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
      changeWidgetPins(her.id, HOME_PAGE, { kind: "pin", id: "vitals", pinned: true }),
    ).resolves.toStrictEqual({ kind: "unchanged" });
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
        () => changeWidgetPins(her.id, HOME_PAGE, { kind: "pin", id: "vitals", pinned: true }),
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
    await expect(changeWidgetPins(her.id, HOME_PAGE, pin)).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(
      doesWriteExpireRead(
        () => readHomePins(her.id),
        () => changeWidgetPins(her.id, HOME_PAGE, pin),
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

    await changeWidgetPins(her.id, HOME_PAGE, { kind: "pin", id: "fight", pinned: true });

    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["vitals"], ["fight"]]);
  });

  test("a change that names no section of Home is refused", async () => {
    const { her } = await twoUsers();

    await expect(
      changeHomePinAction(sentRequest({ kind: "pin", id: "attic", pinned: true })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("home.pinFailed") });
    await expect(readHomePins(her.id)).resolves.toStrictEqual([]);
  });
});
