import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { aMinuteAgo } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import {
  actionRows,
  type Expected,
  failed,
  failNextWrite,
  MARK,
  refused,
  rowOf,
  saved,
  signedOutCount,
} from "./action-rows-test-kit.ts";
import { type Page, page } from "./task-page-test-kit.ts";

const CHANGES: readonly (readonly [
  label: string,
  expected: Expected,
  change: (page: Page) => object,
])[] = [
  ["add", saved("task.add"), (): object => ({ kind: "add", text: `${MARK} new` })],
  [
    "add of a text that is there",
    refused("task.add", "duplicate"),
    ({ first }): object => ({ kind: "add", text: first.text }),
  ],
  [
    "add on two lines",
    refused("task.add", "invalid-text"),
    (): object => ({ kind: "add", text: `${MARK}\n${MARK}` }),
  ],
  [
    "edit",
    saved("task.edit"),
    ({ first }): object => ({
      kind: "edit",
      id: first.id,
      text: `${MARK} edited`,
    }),
  ],
  [
    "edit that changes nothing",
    refused("task.edit", "unchanged"),
    ({ first }): object => ({ kind: "edit", id: first.id, text: first.text }),
  ],
  [
    "split",
    saved("task.split"),
    ({ first }): object => ({
      kind: "split",
      id: first.id,
      texts: [`${MARK} one`, `${MARK} two`],
    }),
  ],
  [
    "split into equal parts",
    refused("task.split", "duplicate"),
    ({ first }): object => ({
      kind: "split",
      id: first.id,
      texts: [`${MARK} one`, `${MARK} one`],
    }),
  ],
  [
    "split with an empty part",
    refused("task.split", "invalid-text"),
    ({ first }): object => ({
      kind: "split",
      id: first.id,
      texts: [`${MARK} one`, " "],
    }),
  ],
  [
    "split into one part",
    refused("task.split", "invalid-input"),
    ({ first }): object => ({ kind: "split", id: first.id, texts: [MARK] }),
  ],
  [
    "check-off",
    saved("task.check-off"),
    ({ first }): object => ({ kind: "check", id: first.id, checkedOff: true }),
  ],
  [
    "undo of a check-off that isn't there",
    refused("task.undo-check-off", "unchanged"),
    ({ first }): object => ({ kind: "check", id: first.id, checkedOff: false }),
  ],
  [
    "move, at the place that it left",
    saved("task.move"),
    ({ first, ideas }): object => ({
      kind: "move",
      id: first.id,
      destination: ideas,
    }),
  ],
  [
    "move of a task that is gone",
    refused("task.move", "missing"),
    ({ ideas }): object => ({
      kind: "move",
      id: crypto.randomUUID(),
      destination: ideas,
    }),
  ],
  [
    "reorder",
    saved("task.reorder"),
    ({ first, second }): object => ({
      kind: "place",
      id: first.id,
      before: second.id,
    }),
  ],
  ["remove", saved("task.remove"), ({ first }): object => ({ kind: "remove", id: first.id })],
  [
    "remove of a task that is gone",
    refused("task.remove", "missing"),
    (): object => ({ kind: "remove", id: crypto.randomUUID() }),
  ],
  ["undo", saved("task.undo-change"), ({ version }): object => ({ kind: "undo", version })],
  [
    "change of an unknown kind",
    refused("task.edit", "invalid-input"),
    (): object => ({ kind: MARK }),
  ],
];

describe(changeTaskAction, () => {
  test.for(CHANGES)("records the %s", async ([, expected, change]) => {
    const here = await page();
    const { owner, grimoireId, passageId } = here;
    await signIn(owner);

    await expect(
      rowOf(owner.id, () =>
        changeTaskAction(sentRequest({ grimoireId, passageId, change: change(here) })),
      ),
    ).resolves.toMatchObject({ ...expected, grimoireId, passageId, count: 1 });
  });

  test("records the undo of a check-off", async () => {
    const { owner, grimoireId, passageId, first } = await page();
    const { id } = first;
    await writePassageContents(owner.id, grimoireId, passageId, {
      kind: "check",
      id,
      checkedOff: true,
    });
    await signIn(owner);

    await expect(
      rowOf(owner.id, () =>
        changeTaskAction({
          grimoireId,
          passageId,
          change: { kind: "check", id, checkedOff: false },
        }),
      ),
    ).resolves.toMatchObject(saved("task.undo-check-off"));
  });

  test("records a cadence that a tally can't have, and an inactive grimoire", async () => {
    const { owner, grimoireId, passageId, counts } = await page();
    await signIn(owner);
    const change = { kind: "add", text: `${MARK} walk`, cadence: "daily" };
    await changeTaskAction(sentRequest({ grimoireId, passageId: counts, change }));
    await changeGrimoireStatus(owner.id, grimoireId, "deleted");
    await changeTaskAction(sentRequest({ grimoireId, passageId, change }));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...refused("task.add", "invalid-input"), passageId: counts },
      { ...refused("task.add", "inactive"), passageId },
    ]);
  });

  test("records a stranger's try on the stranger's account, without the place", async () => {
    const { owner, grimoireId, passageId, first } = await page();
    const stranger = await testUser();
    await signIn(stranger);

    await expect(
      rowOf(stranger.id, () =>
        changeTaskAction({
          grimoireId,
          passageId,
          change: { kind: "remove", id: first.id },
        }),
      ),
    ).resolves.toMatchObject({
      ...refused("task.remove", "missing"),
      grimoireId: null,
      passageId: null,
    });
    await expect(actionRows(owner.id)).resolves.toStrictEqual([]);
  });

  test("records a failure", async () => {
    const { owner, grimoireId, passageId, first } = await page();
    await signIn(owner);
    await failNextWrite();

    await expect(
      rowOf(owner.id, () =>
        changeTaskAction({
          grimoireId,
          passageId,
          change: { kind: "check", id: first.id, checkedOff: true },
        }),
      ),
    ).resolves.toMatchObject({
      ...failed("task.check-off"),
      grimoireId,
      passageId,
    });
  });

  test("records the fight as a check-off left it", async () => {
    const { owner, grimoireId, passageId, first } = await page();
    const fightId = await seedFight(owner, GNOME.id, aMinuteAgo());
    await signIn(owner);

    const row = await rowOf(owner.id, () =>
      changeTaskAction({
        grimoireId,
        passageId,
        change: { kind: "check", id: first.id, checkedOff: true },
      }),
    );

    expect(row).toMatchObject({
      ...saved("task.check-off"),
      fightId,
      monster: GNOME.id,
      fightState: "fighting",
    });
    expect(row.monsterHealth).toBeLessThan(GNOME.hitPoints);
  });

  test("saves no row for someone who is signed out", async () => {
    const { owner, grimoireId, passageId, first } = await page();
    const before = await signedOutCount("task.split");
    const change = {
      kind: "split",
      id: first.id,
      texts: [`${MARK} one`, `${MARK} two`],
    };

    await expect(changeTaskAction(sentRequest({ grimoireId, passageId, change }))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    await expect(actionRows(owner.id)).resolves.toStrictEqual([]);
    await expect(signedOutCount("task.split")).resolves.toBeGreaterThan(before);
  });
});
