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
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGoalTallies,
  readPassages,
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  moveEssayAction,
  saveEssayAction,
} from "@/actions/features/essays/essay-settings-actions.ts";
import { removeLabelAction, renameLabelAction } from "@/actions/features/passages/label-actions.ts";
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
import type { LabelId } from "@/domain/features/passages/label.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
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
  readonly goalId: GoalId;
  readonly otherGoal: GoalId;
  readonly essayId: PassageId;
  readonly labelId: LabelId;
}

async function shelf(): Promise<Shelf> {
  const { her, herData } = await twoUsers();
  const { id: goalId } = await herData.goal(`${MARK} workshop`);
  const { id: otherGoal } = await herData.goal(`${MARK} garden`);
  const { essayId } = await testEssay(her.id, goalId, `${MARK} plans`);
  const { tasks } = await startingPassages(her.id, goalId);
  for (const label of [`${MARK} tools`, `${MARK} wood`]) {
    await writePassageContents(her.id, goalId, tasks.id, {
      kind: "add",
      text: `${label} to buy`,
      label,
    });
  }
  const [first] = await readTasksNow(her.id, goalId, tasks.id);
  const labelId = first?.label?.id;
  requireTestCondition(labelId !== undefined, "The label was not saved");
  return { owner: her, goalId, otherGoal, essayId, labelId };
}

type Fields = Readonly<Record<string, string>>;

const FORMS: readonly (readonly [
  label: string,
  expected: Expected,
  fields: (shelf: Shelf) => Fields,
])[] = [
  [
    "change",
    saved("essay.change"),
    ({ essayId }): Fields => ({ essayId, name: `${MARK} sketches` }),
  ],
  ["missing name", refused("essay.create", "needs-name"), (): Fields => ({ name: "" })],
  [
    "name on two lines",
    refused("essay.create", "invalid-text"),
    (): Fields => ({ name: `${MARK}\n${MARK}` }),
  ],
  [
    "name that is taken",
    refused("essay.create", "name-taken"),
    (): Fields => ({ name: `${MARK} plans` }),
  ],
  [
    "word goal of zero",
    refused("essay.create", "out-of-range"),
    (): Fields => ({ name: `${MARK} essay`, wordGoal: "0" }),
  ],
  [
    "essay that is gone",
    refused("essay.change", "missing"),
    (): Fields => ({ essayId: crypto.randomUUID(), name: `${MARK} lost` }),
  ],
  [
    "essay with no ID",
    refused("essay.change", "invalid-input"),
    (): Fields => ({ essayId: MARK, name: `${MARK} lost` }),
  ],
];

describe(saveEssayAction, () => {
  test.for(FORMS)("records the %s", async ([, expected, fields]) => {
    const here = await shelf();
    const { owner, goalId } = here;

    await expect(
      rowOf(owner.id, () => saveEssayAction(formOf({ goalId, ...fields(here) }))),
    ).resolves.toMatchObject({ ...expected, goalId });
  });

  test("records a new essay with its own ID, and a failure", async () => {
    const { owner, goalId } = await shelf();
    const form = { goalId, name: `${MARK} new` };
    const row = await rowOf(owner.id, () => saveEssayAction(formOf(form)));
    const added = (await readPassages(owner.id, goalId)).at(-1);

    expect(row).toMatchObject({
      ...saved("essay.create"),
      goalId,
      passageId: added?.id,
    });

    await nextMoment();
    await failNextWrite();
    await saveEssayAction(formOf({ ...form, essayId: added?.id ?? "" }));

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      {},
      { ...failed("essay.change"), goalId },
    ]);
  });
});

describe(moveEssayAction, () => {
  test("records a move at the goal that the essay left, and each refusal", async () => {
    const { owner, goalId, otherGoal, essayId } = await shelf();
    const move = { goalId, essayId, destination: otherGoal };
    await testEssay(owner.id, otherGoal, `${MARK} plans`);
    await moveEssayAction(move);
    await nextMoment();
    await moveEssayAction({ ...move, destination: goalId });
    await nextMoment();
    await saveEssayAction(formOf({ goalId, essayId, name: `${MARK} sketches` }));
    await settled(() => moveEssayAction(move));
    await nextMoment();
    await moveEssayAction(move);

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...refused("essay.move", "name-taken"), goalId },
      { ...refused("essay.move", "unchanged"), goalId },
      { ...saved("essay.change"), goalId },
      { ...saved("essay.move"), goalId },
      { ...refused("essay.move", "missing"), goalId },
    ]);
  });
});

describe("label actions", () => {
  test("record each result without the label's name", async () => {
    const { owner, goalId, labelId } = await shelf();
    const label = { goalId, labelId };
    const steps = [
      (): Promise<unknown> => renameLabelAction({ ...label, name: "" }),
      (): Promise<unknown> => renameLabelAction({ ...label, name: `${MARK} WOOD` }),
      (): Promise<unknown> => renameLabelAction({ ...label, name: `${MARK} paint` }),
      (): Promise<unknown> => removeLabelAction(label),
      (): Promise<unknown> => removeLabelAction(label),
    ];
    for (const step of steps) {
      await step();
      await nextMoment();
    }

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...refused("label.rename", "needs-name"), goalId },
      { ...refused("label.rename", "name-taken"), goalId },
      { ...saved("label.rename"), goalId },
      { ...saved("label.remove"), goalId },
      { ...refused("label.remove", "missing"), goalId },
    ]);
  });
});

async function countedPages(): Promise<{
  readonly owner: User;
  readonly passageId: string;
  readonly tally: { readonly goalId: GoalId; readonly id: string };
}> {
  const { owner, goalId } = await shelf();
  const { tallies: counts } = await startingPassages(owner.id, goalId);
  await writePassageContents(owner.id, goalId, counts.id, {
    kind: "add",
    text: `${MARK} pages`,
  });
  const read = await readGoalTallies(owner.id, goalId);
  const [tally] = read?.tallies ?? [];
  requireTestCondition(tally !== undefined, "The tally was not saved");
  return { owner, passageId: counts.id, tally: { goalId, id: tally.id } };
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
    const { goalId } = tally;

    await expect(actionRows(owner.id)).resolves.toMatchObject([
      { ...saved("tally.add"), goalId, passageId, count: 3 },
      {
        ...refused("tally.add", "missing"),
        goalId,
        passageId: null,
        count: 1,
      },
      { ...refused("tally.add", "invalid-input"), goalId, count: 2 },
      { ...failed("tally.add"), goalId, count: 1 },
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
      "essay.move",
      ({ goalId, essayId, otherGoal }: Shelf): Promise<unknown> =>
        moveEssayAction({ goalId, essayId, destination: otherGoal }),
    ],
    ["essay.create", ({ goalId }: Shelf): Promise<unknown> => saveEssayAction(formOf({ goalId }))],
    [
      "label.remove",
      ({ goalId, labelId }: Shelf): Promise<unknown> => removeLabelAction({ goalId, labelId }),
    ],
    [
      "tally.add",
      ({ goalId }: Shelf): Promise<unknown> =>
        incrementTallyAction(
          sentRequest({
            goalId,
            id: crypto.randomUUID(),
            amount: "1",
          }),
        ),
    ],
    [
      "tally.set-day",
      ({ goalId }: Shelf): Promise<unknown> =>
        setTallyDayAction(
          sentRequest({
            goalId,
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
