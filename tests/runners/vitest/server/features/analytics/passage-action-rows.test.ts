import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { missedMorning } from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
import {
  moveEssayAction,
  saveEssayAction,
} from "@/actions/features/essays/essay-settings-actions.ts";
import {
  changeSkirmishAction,
  startSkirmishAction,
} from "@/actions/features/skirmishes/skirmish-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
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
}

async function shelf(): Promise<Shelf> {
  const { her, herData } = await twoUsers();
  const { id: goalId } = await herData.goal(`${MARK} workshop`);
  const { id: otherGoal } = await herData.goal(`${MARK} garden`);
  const { essayId } = await testEssay(her.id, goalId, `${MARK} plans`);
  return { owner: her, goalId, otherGoal, essayId };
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

const START = { mode: "correspondence", monster: GNOME.id } as const;

describe(changeSkirmishAction, () => {
  test("records a start, a flight, its undo, and each refusal", async () => {
    const { owner } = await missedMorning();
    await giveLure(owner.id, START.monster);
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
