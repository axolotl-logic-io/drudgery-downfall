import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { listGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { readStreakGrimoires } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  readGrimoirePassage,
  readGrimoireTallies,
  readPassages,
  readTasksNow,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  incrementTallyAction,
  setTallyDayAction,
} from "@/actions/features/tallies/tally-actions.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { localDate } from "@/util/shared/local-date.ts";
import {
  type GrimoireRoles,
  grimoireWithEveryRole,
} from "./grimoire-roles-test-kit.ts";

// The roles the grimoire is closed to.
const OUTSIDERS = ["pending invitee", "removed member", "stranger"] as const;

// Everything of the shared grimoire, as its owner reads it.
function ownerView(shared: GrimoireRoles): Promise<unknown> {
  const { users, grimoire, tasksPassage, ideas } = shared;
  const owner = users.owner.id;
  return Promise.all([
    getGrimoire(owner, grimoire.id),
    readPassages(owner, grimoire.id),
    readTasksNow(owner, grimoire.id, tasksPassage.id),
    readTasksNow(owner, grimoire.id, ideas.id),
    readExperience(owner),
  ]);
}

// The Passage settings form for a passage of the grimoire, or a new one.
function passageForm(shared: GrimoireRoles, passageId?: string): FormData {
  const form = formOf({
    grimoireId: shared.grimoire.id,
    name: "Firings",
    type: "task",
  });
  if (passageId !== undefined) {
    form.set("passageId", passageId);
  }
  return form;
}

describe("access to a shared grimoire", () => {
  test.for(OUTSIDERS)(
    "a %s reads nothing of the grimoire and changes nothing in it",
    async (role) => {
      const shared = await grimoireWithEveryRole();
      const { grimoire, tasksPassage, ideas, first, second, version } = shared;
      const outsider = shared.users[role];
      const before = await ownerView(shared);
      await signIn(outsider);

      await expect(
        Promise.all([
          listGrimoires(outsider.id),
          getGrimoire(outsider.id, grimoire.id),
          readPassages(outsider.id, grimoire.id),
          readTasksNow(outsider.id, grimoire.id, tasksPassage.id),
          readGrimoirePassage(outsider.id, grimoire.id, tasksPassage.id),
          listQuickAddGrimoiresAction(),
          readStreakGrimoires(outsider.id),
          readGrimoireTallies(outsider.id, grimoire.id),
        ]),
      ).resolves.toStrictEqual([
        [],
        undefined,
        [],
        [],
        undefined,
        { kind: "saved", grimoires: [] },
        [],
        undefined,
      ]);
      await expect(
        markTaskPeriodAction({
          grimoireId: grimoire.id,
          date: localDate(daysFromNow(-1), "UTC"),
          number: 1,
          done: true,
        }),
      ).resolves.toStrictEqual({
        kind: "problem",
        text: HOME_COPY.markUnavailable,
      });
      await expect(
        changeSnoozesAction({
          kind: "snooze",
          grimoireId: grimoire.id,
          number: 1,
          snoozed: true,
        }),
      ).resolves.toStrictEqual({
        kind: "problem",
        text: INBOX_COPY.unavailable,
      });

      const tallyMissing = {
        kind: "problem",
        text: TALLIES_COPY.problems.missing,
      };

      await expect(
        incrementTallyAction({
          grimoireId: grimoire.id,
          id: first.id,
          amount: "1",
        }),
      ).resolves.toStrictEqual(tallyMissing);
      await expect(
        setTallyDayAction({
          grimoireId: grimoire.id,
          id: first.id,
          date: localDate(daysFromNow(-1), "UTC"),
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
              grimoireId: grimoire.id,
              passageId: tasksPassage.id,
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
        saveQuickAddAction({
          grimoireId: grimoire.id,
          passageId: tasksPassage.id,
          text: "Order more cones",
        }),
      ).resolves.toStrictEqual({
        kind: "problem",
        text: QUICK_ADD_COPY.passageUnavailable,
      });

      await expect(ownerView(shared)).resolves.toStrictEqual(before);
    },
  );

  test.for(["owner", "member"] as const)(
    "the %s changes the grimoire's passages",
    async (role) => {
      const shared = await grimoireWithEveryRole();
      const { grimoire, tasksPassage, ideas, first, second } = shared;
      const user = shared.users[role];
      await signIn(user);

      expect((await listGrimoires(user.id)).map(({ id }) => id)).toContain(
        grimoire.id,
      );

      function change(body: TaskChange): ReturnType<typeof changeTaskAction> {
        return changeTaskAction({
          grimoireId: grimoire.id,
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
        readTasksNow(user.id, grimoire.id, tasksPassage.id),
      ).resolves.toMatchObject([{ id: first.id, text: "Wedge porcelain" }]);
      await expect(
        readTasksNow(user.id, grimoire.id, ideas.id),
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
        (await readPassages(shared.users.owner.id, grimoire.id)).map(
          ({ name }) => name,
        ),
      ).toStrictEqual(["Tasks", "Ideas", "Firings"]);
    },
  );
});
