import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { listGoals } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { readHabitGoals } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGoalPassage,
  readGoalTallies,
  readPassages,
  readTasksNow,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { saveEssayAction } from "@/actions/features/essays/essay-settings-actions.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { localDate } from "@/shared/local-date.ts";
import { type GoalRoles, goalWithEveryRole } from "./goal-roles-test-kit.ts";

const OUTSIDERS = ["pending invitee", "removed member", "stranger"] as const;

function ownerView(shared: GoalRoles): Promise<unknown> {
  const { users, goal, tasksPassage, habits } = shared;
  const owner = users.owner.id;
  return Promise.all([
    getGoal(owner, goal.id),
    readPassages(owner, goal.id),
    readTasksNow(owner, goal.id, tasksPassage.id),
    readTasksNow(owner, goal.id, habits.id),
    readExperience(owner),
  ]);
}

function essayForm(shared: GoalRoles, essayId?: string): FormData {
  const form = formOf({
    goalId: shared.goal.id,
    name: "Firings",
  });
  if (essayId !== undefined) {
    form.set("essayId", essayId);
  }
  return form;
}

describe("access to a shared goal", () => {
  test.for(OUTSIDERS)("a %s reads nothing of the goal and changes nothing in it", async (role) => {
    const shared = await goalWithEveryRole();
    const { goal, tasksPassage, habits, first, second, version } = shared;
    const outsider = shared.users[role];
    const before = await ownerView(shared);
    await signIn(outsider);

    await expect(
      Promise.all([
        listGoals(outsider.id),
        getGoal(outsider.id, goal.id),
        readPassages(outsider.id, goal.id),
        readTasksNow(outsider.id, goal.id, tasksPassage.id),
        readGoalPassage(outsider.id, goal.id, tasksPassage.id),
        listQuickAddGoalsAction(),
        readHabitGoals(outsider.id),
        readGoalTallies(outsider.id, goal.id),
      ]),
    ).resolves.toStrictEqual([
      [],
      undefined,
      [],
      [],
      undefined,
      { kind: "saved", goals: [] },
      [],
      undefined,
    ]);
    await expect(
      markHabitDayAction({
        goalId: goal.id,
        date: localDate(daysFromNow(-1), "UTC"),
        number: 1,
        done: true,
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("home.markUnavailable"),
    });
    await expect(
      changeSnoozesAction({
        kind: "snooze",
        goalId: goal.id,
        id: first.id,
        snoozed: true,
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("inbox.unavailable"),
    });

    const tallyMissing = {
      kind: "problem",
      text: t("tallies.problems.missing"),
    };

    await expect(
      incrementTallyAction({
        goalId: goal.id,
        id: first.id,
        amount: "1",
      }),
    ).resolves.toStrictEqual(tallyMissing);
    await expect(
      setTallyDayAction({
        goalId: goal.id,
        id: first.id,
        date: localDate(daysFromNow(-1), "UTC"),
        total: "1",
      }),
    ).resolves.toStrictEqual(tallyMissing);

    await expect(
      undoIncrementAction({
        goalId: goal.id,
        id: first.id,
        date: localDate(daysFromNow(0), "UTC"),
        amount: "1",
      }),
    ).resolves.toStrictEqual(tallyMissing);

    const changes: readonly TaskChange[] = [
      { kind: "add", text: "Sweep the studio" },
      {
        kind: "edit",
        id: first.id,
        text: "Wedge porcelain",
      },
      { kind: "check", id: first.id, checkedOff: true },
      { kind: "move", id: first.id, destination: habits.id },
      { kind: "place", id: second.id, before: first.id },
      { kind: "remove", id: second.id },
      { kind: "undo", version },
    ];

    await expect(
      Promise.all(
        changes.map((change) =>
          changeTaskAction({
            goalId: goal.id,
            passageId: tasksPassage.id,
            change,
          }),
        ),
      ),
    ).resolves.toStrictEqual(
      changes.map(() => ({
        kind: "problem",
        text: t("passages.changeProblems.missing"),
      })),
    );

    await expect(
      Promise.all([
        saveEssayAction(essayForm(shared)),
        saveEssayAction(essayForm(shared, tasksPassage.id)),
      ]),
    ).resolves.toMatchObject([
      { kind: "problem", text: t("goal.unavailable") },
      { kind: "problem", text: t("essay.essayUnavailable") },
    ]);
    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId: tasksPassage.id,
        text: "Order more cones",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("quickAdd.collectionUnavailable"),
    });

    await expect(ownerView(shared)).resolves.toStrictEqual(before);
  });

  test.for(["owner", "member"] as const)("the %s changes what the goal holds", async (role) => {
    const shared = await goalWithEveryRole();
    const { goal, tasksPassage, habits, first, second } = shared;
    const user = shared.users[role];
    await signIn(user);

    expect((await listGoals(user.id)).map(({ id }) => id)).toContain(goal.id);

    function change(body: TaskChange): ReturnType<typeof changeTaskAction> {
      return changeTaskAction({
        goalId: goal.id,
        passageId: tasksPassage.id,
        change: body,
      });
    }
    const saved = { kind: "saved" };

    await expect(
      change({
        kind: "edit",
        id: first.id,
        text: "Wedge porcelain",
      }),
    ).resolves.toMatchObject(saved);
    await expect(change({ kind: "place", id: first.id, before: undefined })).resolves.toStrictEqual(
      saved,
    );

    await expect(
      change({ kind: "move", id: second.id, destination: habits.id }),
    ).resolves.toStrictEqual(saved);
    await expect(readTasksNow(user.id, goal.id, tasksPassage.id)).resolves.toMatchObject([
      { id: first.id, text: "Wedge porcelain" },
    ]);
    await expect(readTasksNow(user.id, goal.id, habits.id)).resolves.toMatchObject([
      { text: "Bisque first" },
      { id: second.id, text: second.text },
    ]);

    await expect(saveEssayAction(essayForm(shared))).resolves.toStrictEqual({
      kind: "saved",
      passageId: expect.any(String),
    });
    expect(
      (await readPassages(shared.users.owner.id, goal.id)).map(({ name }) => name),
    ).toStrictEqual([null, null, null, "Firings"]);
  });
});
