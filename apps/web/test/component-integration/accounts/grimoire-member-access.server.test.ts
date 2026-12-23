// use_case_grimoire_member_access against the test database: the reads, writes
// and Server Actions built on the access predicates let a shared quest's owner
// and accepted member read and change it, while a pending invitee, a removed
// member and a stranger read nothing and change nothing.

import { describe, expect, test } from "vitest";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import {
  listQuickAddGrimoires,
  saveQuickAdd,
} from "@/actions/features/passages/quick-add-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/features/tallies/tally-actions.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { localDate } from "@/shared/rules/streaks/streaks.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { readStreakGrimoires } from "../../support/test-database/home-reads-test-kit.ts";
import {
  readGrimoirePassage,
  readGrimoireTallies,
  readPassages,
  readTasksNow,
} from "../../support/test-database/page-reads-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import {
  type SharedGrimoire,
  sharedGrimoire,
} from "./shared-grimoire-test-kit.ts";

// The roles the quest is closed to.
const OUTSIDERS = ["pending invitee", "removed member", "stranger"] as const;

// Everything of the shared quest, as its owner reads it.
function ownerView(shared: SharedGrimoire): Promise<unknown> {
  const { users, quest, tasksPassage, ideas } = shared;
  const owner = users.owner.id;
  return Promise.all([
    getGrimoire(owner, quest.id),
    readPassages(owner, quest.id),
    readTasksNow(owner, quest.id, tasksPassage.id),
    readTasksNow(owner, quest.id, ideas.id),
    readExperience(owner),
  ]);
}

// The List settings form for a list of the quest, or a new one.
function passageForm(shared: SharedGrimoire, listId?: string): FormData {
  const form = formOf({
    questId: shared.quest.id,
    name: "Firings",
    type: "task",
  });
  if (listId !== undefined) {
    form.set("listId", listId);
  }
  return form;
}

describe("use_case_grimoire_member_access", () => {
  test.each(OUTSIDERS)(
    "a %s reads nothing of the quest and changes nothing in it",
    async (role) => {
      const shared = await sharedGrimoire();
      const { quest, tasksPassage, ideas, first, second, version } = shared;
      const outsider = shared.users[role];
      const before = await ownerView(shared);
      await signIn(outsider);

      await expect(
        Promise.all([
          listGrimoires(outsider.id),
          getGrimoire(outsider.id, quest.id),
          readPassages(outsider.id, quest.id),
          readTasksNow(outsider.id, quest.id, tasksPassage.id),
          readGrimoirePassage(outsider.id, quest.id, tasksPassage.id),
          listQuickAddGrimoires(),
          readStreakGrimoires(outsider.id),
          readGrimoireTallies(outsider.id, quest.id),
        ]),
      ).resolves.toStrictEqual([
        [],
        undefined,
        [],
        [],
        undefined,
        [],
        [],
        undefined,
      ]);
      await expect(
        markTaskPeriodAction({
          questId: quest.id,
          date: localDate(await testDatabaseTime(-1), "UTC"),
          number: 1,
          done: true,
        }),
      ).resolves.toStrictEqual({
        kind: "problem",
        text: HOME_COPY.markUnavailable,
      });

      const tallyMissing = {
        kind: "problem",
        text: TALLIES_COPY.problems.missing,
      };

      await expect(
        incrementTallyAction({
          questId: quest.id,
          id: first.id,
          amount: "1",
        }),
      ).resolves.toStrictEqual(tallyMissing);
      await expect(
        setTallyDayAction({
          questId: quest.id,
          id: first.id,
          date: localDate(await testDatabaseTime(-1), "UTC"),
          total: "1",
        }),
      ).resolves.toStrictEqual(tallyMissing);

      const changes: readonly TaskChange[] = [
        { kind: "add", text: "Sweep the studio" },
        {
          kind: "edit",
          id: first.id,
          text: "Wedge porcelain",
          cadence: "daily",
        },
        { kind: "check", id: first.id, checkedOff: true },
        { kind: "move", id: first.id, destination: ideas.id },
        { kind: "place", id: second.id, before: first.id },
        { kind: "remove", id: second.id },
        { kind: "undo", version },
      ];

      await expect(
        Promise.all(
          changes.map((change) =>
            changeTaskAction({
              questId: quest.id,
              listId: tasksPassage.id,
              change,
            }),
          ),
        ),
      ).resolves.toStrictEqual(
        changes.map(() => ({
          kind: "problem",
          text: PASSAGES_COPY.changeProblems.missing,
        })),
      );

      await expect(
        Promise.all([
          savePassageAction({}, passageForm(shared)),
          savePassageAction({}, passageForm(shared, tasksPassage.id)),
        ]),
      ).resolves.toMatchObject([
        { error: PASSAGES_COPY.unavailable },
        { error: PASSAGES_COPY.unavailable },
      ]);
      await expect(
        saveQuickAdd({
          questId: quest.id,
          listId: tasksPassage.id,
          text: "Order more cones",
        }),
      ).resolves.toStrictEqual({
        kind: "problem",
        text: QUICK_ADD_COPY.passageUnavailable,
      });

      await expect(ownerView(shared)).resolves.toStrictEqual(before);
    },
  );

  test.each(["owner", "member"] as const)(
    "the %s changes the quest's lists",
    async (role) => {
      const shared = await sharedGrimoire();
      const { quest, tasksPassage, ideas, first, second } = shared;
      const user = shared.users[role];
      await signIn(user);

      expect((await listGrimoires(user.id)).map(({ id }) => id)).toContain(
        quest.id,
      );

      function change(body: TaskChange): ReturnType<typeof changeTaskAction> {
        return changeTaskAction({
          questId: quest.id,
          listId: tasksPassage.id,
          change: body,
        });
      }
      const saved = { kind: "saved" };

      await expect(
        change({
          kind: "edit",
          id: first.id,
          text: "Wedge porcelain",
          cadence: "daily",
        }),
      ).resolves.toMatchObject(saved);
      await expect(
        change({ kind: "place", id: first.id, before: undefined }),
      ).resolves.toStrictEqual(saved);

      await expect(
        change({ kind: "move", id: second.id, destination: ideas.id }),
      ).resolves.toStrictEqual(saved);
      await expect(
        readTasksNow(user.id, quest.id, tasksPassage.id),
      ).resolves.toMatchObject([{ id: first.id, text: "Wedge porcelain" }]);
      await expect(
        readTasksNow(user.id, quest.id, ideas.id),
      ).resolves.toMatchObject([
        { text: "Bisque first" },
        { id: second.id, text: second.text },
      ]);

      await expect(
        savePassageAction({}, passageForm(shared)),
      ).resolves.toStrictEqual({
        saved: true,
      });
      expect(
        (await readPassages(shared.users.owner.id, quest.id)).map(
          ({ name }) => name,
        ),
      ).toStrictEqual(["Tasks", "Ideas", "Firings"]);
    },
  );
});
