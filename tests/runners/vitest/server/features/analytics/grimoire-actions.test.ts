import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { redirectOf } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  MARKED,
  savedAction,
  signedOutCount,
  takeSavedActions,
  whileChangesFail,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { addInvitee } from "#tests/shared/stored-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import {
  answerInvitationAction,
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/features/grimoires/membership-actions.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";
import {
  type Case,
  place,
  rename,
  start,
} from "./grimoire-actions-test-kit.ts";

const CHANGES: readonly Case[] = [
  {
    does: "renaming",
    action: "grimoire.rename",
    run: ({ grimoireId }) => rename(grimoireId, MARKED),
  },
  {
    does: "changing the status",
    action: "grimoire.change-status",
    run: ({ grimoireId }) =>
      changeGrimoireStatusAction({ grimoireId, status: "deleted" }),
  },
  {
    does: "inviting",
    action: "grimoire.invite",
    run: ({ grimoireId }) =>
      inviteToGrimoireAction({ grimoireId, email: testAddress() }),
  },
  {
    does: "removing a member",
    action: "grimoire.remove-member",
    run: ({ grimoireId, member }) =>
      removeFromGrimoireAction({ grimoireId, person: member.id }),
  },
];

describe("grimoire actions", () => {
  test.for(CHANGES)(
    "$does saves the person who did it, and where",
    async ({ action, run }) => {
      const found = await place();

      await expect(run(found)).resolves.toMatchObject({ kind: "saved" });
      await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
        savedAction(action, "saved", null, { grimoireId: found.grimoireId }),
      ]);
      await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
    },
  );

  test.for(CHANGES)(
    "$does saves a failure when the change can't be saved",
    async ({ action, run }) => {
      const found = await place();
      spyOnErrorLog();
      await whileChangesFail(() =>
        expect(run(found)).resolves.toMatchObject({ kind: "problem" }),
      );

      await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
        savedAction(action, "failed", "database-unreachable", {
          grimoireId: found.grimoireId,
        }),
      ]);
    },
  );

  test("a new grimoire is saved before its page opens, and a failure is saved too", async () => {
    const user = await testUser();
    await signIn(user);
    const opened = await redirectOf(() => start(MARKED, MARKED));
    const [saved, ...others] = await takeSavedActions(user);
    const grimoireId = saved?.grimoireId ?? null;

    expect(others).toStrictEqual([]);
    expect(saved).toStrictEqual(
      savedAction("grimoire.create", "saved", null, { grimoireId }),
    );
    expect(grimoireId).not.toBeNull();
    expect(opened).toBe(`${GRIMOIRES_PATH}/${grimoireId}`);

    spyOnErrorLog();
    await whileChangesFail(() => start(MARKED));

    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("grimoire.create", "failed", "database-unreachable"),
    ]);
  });

  test("an answer names only the invited person, and a failure is saved", async () => {
    const { owner, outsider, grimoireId } = await place();
    await addInvitee(owner, grimoireId, outsider);
    await signIn(outsider);
    spyOnErrorLog();
    await whileChangesFail(() =>
      answerInvitationAction({ grimoireId, accept: true }),
    );

    // The grimoire isn't open to someone who hasn't joined it.
    await expect(takeSavedActions(outsider)).resolves.toStrictEqual([
      savedAction(
        "grimoire.answer-invitation",
        "failed",
        "database-unreachable",
      ),
    ]);

    await answerInvitationAction({ grimoireId, accept: true });

    await expect(takeSavedActions(outsider)).resolves.toStrictEqual([
      savedAction("grimoire.answer-invitation", "saved", null, { grimoireId }),
    ]);
    await expect(takeSavedActions(owner)).resolves.toStrictEqual([]);
  });

  test("leaving a grimoire is saved before the redirect", async () => {
    const { member, grimoireId } = await place();
    await signIn(member);
    await redirectOf(() =>
      removeFromGrimoireAction({ grimoireId, person: member.id }),
    );

    // By the time the row is saved, the grimoire is closed to them.
    await expect(takeSavedActions(member)).resolves.toStrictEqual([
      savedAction("grimoire.remove-member", "saved"),
    ]);
  });

  test("signed-out use only adds to a count", async () => {
    const found = await place();
    forgetSessionCookie();
    for (const { action, run } of CHANGES) {
      // biome-ignore lint/performance/noAwaitInLoops: Each count follows the last request.
      const before = await signedOutCount(action, "refused");
      await redirectOf(() => run(found));

      await expect(signedOutCount(action, "refused")).resolves.toBeGreaterThan(
        before,
      );
    }

    await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([]);
    await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
  });
});
