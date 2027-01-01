import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGrimoireTallies,
  readPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import {
  changeSkirmishAction,
  startSkirmishAction,
} from "@/actions/features/skirmishes/skirmish-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import {
  actionRows,
  type Expected,
  failed,
  failNextWrite,
  MARK,
  nextMoment,
  refused,
  rowOf,
  saved,
  settled,
  signedOutCount,
} from "./action-rows-test-kit.ts";

interface Shelf {
  readonly owner: User;
  readonly grimoireId: GrimoireId;
  readonly otherGrimoire: GrimoireId;
  readonly passageId: PassageId;
}

async function shelf(): Promise<Shelf> {
  const { her, herData } = await twoUsers();
  const { id: grimoireId } = await herData.grimoire(`${MARK} workshop`);
  const { id: otherGrimoire } = await herData.grimoire(`${MARK} garden`);
  const { id: passageId } = await savedPassage(her.id, grimoireId, {
    name: `${MARK} plans`,
    type: "task",
  });
  return { owner: her, grimoireId, otherGrimoire, passageId };
}

type Fields = Readonly<Record<string, string>>;

const FORMS: readonly (readonly [
  label: string,
  expected: Expected,
  fields: (shelf: Shelf) => Fields,
])[] = [
  [
    "change",
    saved("passage.change"),
    ({ passageId }): Fields => ({ passageId, name: `${MARK} sketches` }),
  ],
  [
    "move, at the grimoire that it left",
    saved("passage.move"),
    ({ passageId, otherGrimoire }): Fields => ({
      passageId,
      name: `${MARK} plans`,
      destination: otherGrimoire,
    }),
  ],
  ["missing name", refused("passage.create", "needs-name"), (): Fields => ({ name: "" })],
  [
    "name on two lines",
    refused("passage.create", "invalid-text"),
    (): Fields => ({ name: `${MARK}\n${MARK}` }),
  ],
  [
    "name that is taken",
    refused("passage.create", "name-taken"),
    (): Fields => ({ name: `${MARK} plans` }),
  ],
  [
    "word goal of zero",
    refused("passage.create", "out-of-range"),
    (): Fields => ({ name: `${MARK} essay`, type: "essay", wordGoal: "0" }),
  ],
  [
    "unknown kind of passage",
    refused("passage.create", "invalid-input"),
    (): Fields => ({ name: `${MARK} plans`, type: MARK }),
  ],
  [
    "passage that is gone",
    refused("passage.change", "missing"),
    (): Fields => ({ passageId: crypto.randomUUID(), name: `${MARK} lost` }),
  ],
];

describe(savePassageAction, () => {
  test.for(FORMS)("records the %s", async ([, expected, fields]) => {
    const here = await shelf();
    const { owner, grimoireId } = here;

    await expect(
      rowOf(owner.id, () =>
        savePassageAction(formOf({ grimoireId, type: "task", ...fields(here) })),
      ),
    ).resolves.toMatchObject({ ...expected, grimoireId });
  });

  test("records a new passage with its own ID", async () => {
    const { owner, grimoireId } = await shelf();
    const row = await rowOf(owner.id, () =>
      savePassageAction(formOf({ grimoireId, type: "task", name: `${MARK} new` })),
    );
    const added = (await readPassages(owner.id, grimoireId)).at(-1);

    expect(row).toMatchObject({
      ...saved("passage.create"),
      grimoireId,
      passageId: added?.id,
    });
  });

  test("records a move to an inactive grimoire, and a failure", async () => {
    const { owner, grimoireId, otherGrimoire, passageId } = await shelf();
    const name = `${MARK} plans`;
    const form = { grimoireId, passageId, type: "task", name };
    await changeGrimoireStatus(owner.id, otherGrimoire, "deleted");
    await savePassageAction(formOf({ ...form, destination: otherGrimoire }));
    await failNextWrite();
    await savePassageAction(formOf(form));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...refused("passage.move", "inactive"), grimoireId, passageId },
      { ...failed("passage.change"), grimoireId, passageId },
    ]);
  });
});

async function countedPages(): Promise<{
  readonly owner: User;
  readonly passageId: string;
  readonly tally: { readonly grimoireId: GrimoireId; readonly id: string };
}> {
  const { owner, grimoireId } = await shelf();
  const counts = await savedPassage(owner.id, grimoireId, {
    name: `${MARK} counts`,
    type: "tally",
  });
  await writePassageContents(owner.id, grimoireId, counts.id, {
    kind: "add",
    text: `${MARK} pages`,
  });
  const read = await readGrimoireTallies(owner.id, grimoireId);
  const [tally] = read?.tallies ?? [];
  requireTestCondition(tally !== undefined, "The tally was not saved");
  return { owner, passageId: counts.id, tally: { grimoireId, id: tally.id } };
}

describe("tally actions", () => {
  test("count repeated taps in one row for each result", async () => {
    const { owner, passageId, tally } = await countedPages();
    const gone = { ...tally, id: crypto.randomUUID() };
    for (const request of [
      { ...tally, amount: "1" },
      { ...tally, amount: "2.5" },
      { ...gone, amount: "1" },
      { ...tally, amount: MARK },
      { ...tally, amount: MARK },
      { ...tally, amount: "1" },
    ]) {
      await incrementTallyAction(sentRequest(request));
      await actionRows(owner.id);
    }
    await failNextWrite();
    await incrementTallyAction(sentRequest({ ...tally, amount: "1" }));
    const { grimoireId } = tally;

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("tally.add"), grimoireId, passageId, count: 3 },
      {
        ...refused("tally.add", "missing"),
        grimoireId,
        passageId: null,
        count: 1,
      },
      { ...refused("tally.add", "invalid-input"), grimoireId, count: 2 },
      { ...failed("tally.add"), grimoireId, count: 1 },
    ]);
  });

  test("save a row for each day that is set and each undo", async () => {
    const { owner, tally } = await countedPages();
    const today = daysFromNow(0).toISOString().slice(0, "2026-12-25".length);
    await setTallyDayAction(sentRequest({ ...tally, date: today, total: "4" }));
    await setTallyDayAction(sentRequest({ ...tally, date: today, total: "5" }));
    await setTallyDayAction(sentRequest({ ...tally, date: "1999-01-01", total: "5" }));
    await undoIncrementAction(sentRequest({ ...tally, date: today, amount: "1" }));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("tally.set-day"), count: 1 },
      { ...saved("tally.set-day"), count: 1 },
      { ...refused("tally.set-day", "out-of-range"), count: 1 },
      { ...saved("tally.undo-add"), count: 1 },
    ]);
  });

  test("record a total that is too large", async () => {
    const { owner, tally } = await countedPages();
    await incrementTallyAction(sentRequest({ ...tally, amount: "999999999999" }));
    await incrementTallyAction(sentRequest({ ...tally, amount: "999999999999" }));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      saved("tally.add"),
      refused("tally.add", "too-large"),
    ]);
  });
});

const START = { mode: "correspondence", monster: GNOME.id, nickname: "Dipper" } as const;

describe(changeSkirmishAction, () => {
  test("records a start, a flight, its undo, and each refusal", async () => {
    const { owner } = await missedMorning();
    await signIn(owner);
    await settled(() => startSkirmishAction(START));
    const [{ fightId: skirmish } = { fightId: null }] = await actionRows(owner.id);
    await settled(() => startSkirmishAction(START));
    await changeSkirmishAction(sentRequest({ kind: "flee", skirmish }));
    await changeSkirmishAction(sentRequest({ kind: "undo-flee", skirmish }));
    await changeSkirmishAction(sentRequest({ kind: "flee", skirmish: crypto.randomUUID() }));
    await changeSkirmishAction(sentRequest({ kind: "flee", skirmish: MARK }));
    await nextMoment();
    await changeSkirmishAction(sentRequest({ kind: MARK }));
    await nextMoment();
    await failNextWrite();
    await changeSkirmishAction(sentRequest({ kind: "flee", skirmish }));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("skirmish.start"), fightId: skirmish, fightState: "fighting" },
      refused("skirmish.start", "unavailable"),
      { ...saved("skirmish.flee"), fightId: skirmish, fightState: "fled" },
      { ...saved("skirmish.undo-flee"), fightId: skirmish, fightState: "fighting" },
      refused("skirmish.flee", "unavailable"),
      refused("skirmish.flee", "invalid-input"),
      refused("skirmish.flee", "invalid-input"),
      failed("skirmish.flee"),
    ]);
  });
});

describe("someone who is signed out", () => {
  test.for([
    [
      "passage.move",
      ({ grimoireId, passageId, otherGrimoire }: Shelf): Promise<unknown> =>
        savePassageAction(
          formOf({
            grimoireId,
            passageId,
            destination: otherGrimoire,
            type: "task",
            name: MARK,
          }),
        ),
    ],
    [
      "passage.create",
      ({ grimoireId }: Shelf): Promise<unknown> => savePassageAction(formOf({ grimoireId })),
    ],
    [
      "tally.add",
      ({ grimoireId }: Shelf): Promise<unknown> =>
        incrementTallyAction(
          sentRequest({
            grimoireId,
            id: crypto.randomUUID(),
            amount: "1",
          }),
        ),
    ],
    [
      "tally.set-day",
      ({ grimoireId }: Shelf): Promise<unknown> =>
        setTallyDayAction(
          sentRequest({
            grimoireId,
            id: crypto.randomUUID(),
            date: "2026-12-25",
            total: "1",
          }),
        ),
    ],
    ["skirmish.start", (): Promise<unknown> => startSkirmishAction(START)],
  ] as const)("only adds to the total of %s", async ([action, act]) => {
    const here = await shelf();
    forgetSessionCookie();
    const before = await signedOutCount(action);
    await settled(() => act(here));

    await expect(actionRows(here.owner.id)).resolves.toStrictEqual([]);
    await expect(signedOutCount(action)).resolves.toBeGreaterThan(before);
  });
});
