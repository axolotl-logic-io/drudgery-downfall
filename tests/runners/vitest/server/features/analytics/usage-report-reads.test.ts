import { describe, expect, test } from "vitest";
import {
  saveAction,
  saveView,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { makeAdmin } from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import { SKIRMISH_CODE, type SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { setTestAccount } from "@/server/features/analytics/test-account-writes.ts";
import { readUsageReport } from "@/server/features/analytics/usage-report-reads.ts";
import { randomCode } from "@/server/shared/crypto.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";
import { SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH } from "@/shared/constants/skirmishes.ts";

withOwnDatabase("usage_report");

const NOW = new Date("2026-06-10T12:00:00Z");
const OPTIONS = {
  from: new Date("2026-06-03T00:00:00Z"),
  shouldIncludeTests: false,
  shouldIncludeAdmins: true,
  now: NOW,
};

async function startFight(hostId: UserId): Promise<SkirmishId> {
  const startedAt = new Date("2026-06-01T10:00:00Z");
  const [fight] = await getDb()
    .insert(skirmishes)
    .values({
      code: SKIRMISH_CODE.parse(randomCode(SKIRMISH_CODE_CHARACTERS, SKIRMISH_CODE_LENGTH)),
      hostId,
      monster: "spider",
      startedAt,
    })
    .returning({ id: skirmishes.id });
  if (fight === undefined) {
    throw new Error("The fight was not saved");
  }
  return fight.id;
}

describe(readUsageReport, () => {
  test("counts actions, pages and accounts from the first UTC day", async () => {
    const [ada, ben] = await twoAccounts();
    await saveAction(ada, "2026-06-03T00:00:00Z", {
      count: 4,
      lastAt: new Date("2026-06-03T20:00:00Z"),
    });
    await saveAction(ada, "2026-06-02T23:59:59.999Z", { count: 100 });
    await saveAction(ben, "2026-06-09T12:00:00Z", { outcome: "refused" });
    await saveAction(ben, "2026-06-09T12:00:00Z", { outcome: "failed" });
    await saveAction(ada, "2026-06-09T12:00:00Z", {
      action: "fight.start",
      outcome: "abandoned",
    });
    await saveView(ada, "2026-06-09T12:00:00Z");
    await saveView(ada, "2026-06-09T13:00:00Z");
    await saveView(ben, "2026-06-09T12:00:00Z", { route: "/timer" });

    await expect(readUsageReport(OPTIONS)).resolves.toStrictEqual({
      since: "2026-06-03",
      activeAccounts: [{ startsOn: null, accounts: 2 }],
      actions: [
        {
          startsOn: null,
          action: "task.add",
          saved: 4,
          refused: 1,
          failed: 1,
          abandoned: 0,
          accounts: 2,
        },
        {
          startsOn: null,
          action: "fight.start",
          saved: 0,
          refused: 0,
          failed: 0,
          abandoned: 1,
          accounts: 1,
        },
      ],
      pages: [
        { startsOn: null, route: "/", views: 2, accounts: 1 },
        { startsOn: null, route: "/timer", views: 1, accounts: 1 },
      ],
      fights: [],
    });
  });

  test("leaves test accounts out unless asked", async () => {
    const [ada, ben] = await twoAccounts();
    await saveView(ada, "2026-06-09T12:00:00Z");
    await saveView(ben, "2026-06-09T12:00:00Z");
    await setTestAccount(ada, true, NOW);

    await expect(readUsageReport(OPTIONS)).resolves.toMatchObject({
      activeAccounts: [{ accounts: 1 }],
      pages: [{ views: 1 }],
    });
    await expect(readUsageReport({ ...OPTIONS, shouldIncludeTests: true })).resolves.toMatchObject({
      activeAccounts: [{ accounts: 2 }],
      pages: [{ views: 2 }],
    });
  });

  test("leaves admins out when asked", async () => {
    const [ada, ben] = await twoAccounts();
    await saveView(ada, "2026-06-09T12:00:00Z");
    await saveView(ben, "2026-06-09T12:00:00Z");
    await makeAdmin(ada);

    await expect(readUsageReport(OPTIONS)).resolves.toMatchObject({
      activeAccounts: [{ accounts: 2 }],
      pages: [{ views: 2 }],
    });
    await expect(
      readUsageReport({ ...OPTIONS, shouldIncludeAdmins: false }),
    ).resolves.toMatchObject({
      activeAccounts: [{ accounts: 1 }],
      pages: [{ views: 1 }],
    });
  });

  test("counts each fight once, by its latest state", async () => {
    const [ada, ben] = await twoAccounts();
    const [slain, going, old] = await Promise.all([
      startFight(ada),
      startFight(ben),
      startFight(ben),
    ]);
    const ended = new Date("2026-06-08T12:00:00Z");
    // This row was first saved before the view, and changed after it.
    await saveAction(ada, "2026-06-08T10:00:00Z", {
      lastAt: ended,
      fightId: slain,
      monster: "spider",
      fightState: "slaying",
      fightEndedAt: ended,
    });
    await saveView(ada, "2026-06-08T11:00:00Z", {
      fightId: slain,
      monster: "spider",
      fightState: "fighting",
    });
    await saveView(ben, "2026-06-08T11:00:00Z", {
      fightId: going,
      monster: "spider",
      fightState: "fighting",
    });
    // This fight ended before the window, and the page still showed it.
    await saveView(ben, "2026-06-08T09:00:00Z", {
      fightId: old,
      monster: "ghost",
      fightState: "fled",
      fightEndedAt: new Date("2026-06-01T12:00:00Z"),
    });

    const { fights } = await readUsageReport(OPTIONS);

    expect(fights).toStrictEqual([
      {
        startsOn: null,
        monster: "spider",
        fights: 2,
        slain: 1,
        defeated: 0,
        fled: 0,
        accounts: 2,
      },
    ]);
  });

  test("counts an ending that an overlapping action didn't see yet", async () => {
    const [ada] = await twoAccounts();
    const spider = { fightId: await startFight(ada), monster: "spider" };
    await saveAction(ada, "2026-06-08T10:00:00Z", {
      ...spider,
      fightState: "slaying",
      fightEndedAt: new Date("2026-06-08T10:00:00.900Z"),
    });
    await saveAction(ada, "2026-06-08T10:00:00.300Z", {
      ...spider,
      fightState: "fighting",
    });

    await expect(readUsageReport(OPTIONS)).resolves.toMatchObject({
      fights: [{ fights: 1, slain: 1 }],
    });
  });

  test("counts a fight that someone returned to as still going", async () => {
    const [ada] = await twoAccounts();
    const spider = { fightId: await startFight(ada), monster: "spider" };
    await saveAction(ada, "2026-06-08T10:00:00Z", {
      ...spider,
      fightState: "fled",
      fightEndedAt: new Date("2026-06-08T10:00:00Z"),
    });
    await saveAction(ada, "2026-06-08T10:00:05Z", {
      ...spider,
      fightState: "fighting",
    });

    await expect(readUsageReport(OPTIONS)).resolves.toMatchObject({
      fights: [{ fights: 1, fled: 0 }],
    });
  });
});
