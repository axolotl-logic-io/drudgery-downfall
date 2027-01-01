import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readHomePins } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import type { HomePin } from "@/domain/features/home/home-pins.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeWidgetPins } from "@/server/features/pins/widget-pin-writes.ts";
import { HOME_PAGE } from "@/server/features/pins/widget-pins.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { pinRows } from "@/shared/features/pins/pin-layout.ts";

/** A saved pin's widget and row. */
type HomeRow = readonly [id: string, row: number];

async function savePins(user: UserId, pins: readonly HomePin[]): Promise<void> {
  await getDb().update(users).set({ homePins: pins }).where(eq(users.id, user));
}

describe("the pins on Home", () => {
  test("a new account has only the Menu, and the first pin goes with it", async () => {
    const { her, other } = await twoUsers();
    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["inbox"]]);

    await changeHomePinAction({ kind: "pin", id: "vitals", pinned: true });

    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["inbox"], ["vitals"]]);
    expect(pinRows(await readHomePins(other.id))).toStrictEqual([["inbox"]]);
  });

  test("a new account that unpins the Menu has no pins", async () => {
    const { her } = await twoUsers();

    await expect(
      changeHomePinAction({ kind: "pin", id: "inbox", pinned: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(readHomePins(her.id)).resolves.toStrictEqual([]);
  });

  test.for<{ readonly name: string; readonly pins: readonly HomePin[] }>([
    { name: "other pins", pins: [{ id: "vitals", row: 0 }] },
    { name: "no pins", pins: [] },
  ])("an account that saved $name keeps them", async ({ pins }) => {
    const { her } = await twoUsers();
    await savePins(her.id, pins);

    await expect(readHomePins(her.id)).resolves.toStrictEqual(pins);
  });

  test("pins, unpins and moves only the user's own sections", async () => {
    const { her, other } = await twoUsers();
    await savePins(her.id, []);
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
      changeHomePinAction({ kind: "pin", id: "inbox", pinned: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      changeHomePinAction({
        kind: "move",
        id: "inbox",
        target: "fight",
        edge: "above",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });

    expect(pinRows(await read())).toStrictEqual([["inbox"], ["fight"]]);
    expect(pinRows(await readHomePins(other.id))).toStrictEqual([["inbox"]]);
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
    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["inbox"], ["vitals"]]);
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

  test.for<{ readonly name: string; readonly saved: readonly HomeRow[]; readonly rows: unknown }>([
    {
      name: "gives its place to the Inbox",
      saved: [
        ["vitals", 0],
        ["recurring", 1],
        ["fight", 1],
        ["consistency", 2],
      ],
      rows: [["vitals"], ["inbox", "fight"], ["consistency"]],
    },
    {
      name: "goes when the Inbox is pinned too",
      saved: [
        ["vitals", 0],
        ["recurring", 1],
        ["inbox", 2],
      ],
      rows: [["vitals"], ["inbox"]],
    },
  ])("a pin of the old Repeatable tasks widget $name", async ({ saved, rows }) => {
    const { her } = await twoUsers();
    await getDb()
      .update(users)
      .set({ homePins: sql`${JSON.stringify(saved.map(([id, row]) => ({ id, row })))}::jsonb` })
      .where(eq(users.id, her.id));

    expect(pinRows(await readHomePins(her.id))).toStrictEqual(rows);

    await changeWidgetPins(her.id, HOME_PAGE, { kind: "pin", id: "vitals", pinned: false });
    await changeWidgetPins(her.id, HOME_PAGE, { kind: "pin", id: "inbox", pinned: false });

    expect((await readHomePins(her.id)).map(({ id }) => id)).not.toContain("inbox");
  });

  test("a pin of the old My goals widget goes, and its row closes", async () => {
    const { her } = await twoUsers();
    const saved: readonly HomeRow[] = [
      ["inbox", 0],
      ["goals", 0],
      ["vitals", 1],
      ["goals", 2],
      ["fight", 3],
      ["consistency", 3],
    ];
    await getDb()
      .update(users)
      .set({ homePins: sql`${JSON.stringify(saved.map(([id, row]) => ({ id, row })))}::jsonb` })
      .where(eq(users.id, her.id));

    expect(pinRows(await readHomePins(her.id))).toStrictEqual([
      ["inbox"],
      ["vitals"],
      ["fight", "consistency"],
    ]);
  });

  test("a change that names no section of Home is refused", async () => {
    const { her } = await twoUsers();

    await expect(
      changeHomePinAction(sentRequest({ kind: "pin", id: "attic", pinned: true })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("home.pinFailed") });
    expect(pinRows(await readHomePins(her.id))).toStrictEqual([["inbox"]]);
  });
});
