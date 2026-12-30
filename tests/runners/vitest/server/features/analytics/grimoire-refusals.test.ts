import { describe, expect, test } from "vitest";
import { setCountedFor } from "#tests/runners/vitest/server/features/grimoires/invitation-limit-test-kit.ts";
import {
  MARKED,
  savedAction,
  takeSavedActions,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { testAddress } from "#tests/shared/test-database/user-test-kit.ts";
import {
  changeGrimoireStatusAction,
  startGrimoireAction,
} from "@/actions/features/grimoires/grimoire-actions.ts";
import {
  changeGrimoirePinAction,
  setGrimoirePinPassagesAction,
} from "@/actions/features/grimoires/grimoire-pin-actions.ts";
import {
  answerInvitationAction,
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/features/grimoires/membership-actions.ts";
import type { ActionReason } from "@/domain/features/analytics/usage-event.ts";
import {
  GRIMOIRE_NAME_MAX,
  INVITATIONS_PER_HOUR,
  MOTIVATION_MAX,
} from "@/shared/constants/grimoires.ts";
import { type Case, place, rename, start } from "./grimoire-actions-test-kit.ts";

interface Refusal extends Case {
  readonly reason: ActionReason;
  // Set when the request names a grimoire that the account can open.
  readonly isPlaced?: true;
}

const NOWHERE = "00000000-0000-4000-8000-000000000000";

const REFUSALS: readonly Refusal[] = [
  {
    does: "a new grimoire with no name",
    action: "grimoire.create",
    reason: "needs-name",
    run: () => start(" "),
  },
  {
    does: "a new grimoire with two lines in its name",
    action: "grimoire.create",
    reason: "invalid-text",
    run: () => start(`${MARKED}\nPines`),
  },
  {
    does: "a new grimoire with a long name",
    action: "grimoire.create",
    reason: "too-large",
    run: () => start(MARKED.repeat(GRIMOIRE_NAME_MAX)),
  },
  {
    does: "a new grimoire with a long motivation",
    action: "grimoire.create",
    reason: "too-large",
    run: () => start(MARKED, MARKED.repeat(MOTIVATION_MAX)),
  },
  {
    does: "a malformed new grimoire",
    action: "grimoire.create",
    reason: "invalid-input",
    run: () => startGrimoireAction(sentRequest({ name: MARKED })),
  },
  {
    does: "a malformed rename",
    action: "grimoire.rename",
    reason: "invalid-input",
    run: () => rename(MARKED, MARKED),
  },
  {
    does: "renaming to nothing",
    action: "grimoire.rename",
    reason: "needs-name",
    isPlaced: true,
    run: ({ grimoireId }) => rename(grimoireId, " "),
  },
  {
    does: "renaming a missing grimoire",
    action: "grimoire.rename",
    reason: "missing",
    run: () => rename(NOWHERE, MARKED),
  },
  {
    does: "a malformed status",
    action: "grimoire.change-status",
    reason: "invalid-input",
    run: () => changeGrimoireStatusAction(sentRequest({ status: MARKED })),
  },
  {
    does: "the status of a missing grimoire",
    action: "grimoire.change-status",
    reason: "missing",
    run: () => changeGrimoireStatusAction(sentRequest({ grimoireId: NOWHERE, status: "deleted" })),
  },
  {
    does: "a malformed answer",
    action: "grimoire.answer-invitation",
    reason: "invalid-input",
    run: () => answerInvitationAction(sentRequest({ accept: MARKED })),
  },
  {
    does: "answering a missing invitation",
    action: "grimoire.answer-invitation",
    reason: "missing",
    run: () => answerInvitationAction(sentRequest({ grimoireId: NOWHERE, accept: true })),
  },
  {
    does: "inviting an address that isn't one",
    action: "grimoire.invite",
    reason: "invalid-text",
    isPlaced: true,
    run: ({ grimoireId }) => inviteToGrimoireAction({ grimoireId, email: MARKED }),
  },
  {
    does: "a malformed invitation",
    action: "grimoire.invite",
    reason: "invalid-input",
    run: () => inviteToGrimoireAction(sentRequest({ grimoireId: MARKED, email: testAddress() })),
  },
  {
    does: "inviting someone who is already in the grimoire",
    action: "grimoire.invite",
    reason: "duplicate",
    isPlaced: true,
    run: ({ grimoireId, member }) => inviteToGrimoireAction({ grimoireId, email: member.email }),
  },
  {
    does: "inviting to a missing grimoire",
    action: "grimoire.invite",
    reason: "missing",
    run: () => inviteToGrimoireAction(sentRequest({ grimoireId: NOWHERE, email: testAddress() })),
  },
  {
    does: "inviting too many people",
    action: "grimoire.invite",
    reason: "limited",
    isPlaced: true,
    run: async ({ owner, grimoireId }) => {
      await setCountedFor(owner, INVITATIONS_PER_HOUR);
      return await inviteToGrimoireAction({ grimoireId, email: testAddress() });
    },
  },
  {
    does: "a malformed removal",
    action: "grimoire.remove-member",
    reason: "invalid-input",
    run: () => removeFromGrimoireAction(sentRequest({ person: MARKED })),
  },
  {
    does: "removing someone who isn't in the grimoire",
    action: "grimoire.remove-member",
    reason: "missing",
    isPlaced: true,
    run: ({ grimoireId, outsider }) =>
      removeFromGrimoireAction({ grimoireId, person: outsider.id }),
  },
  {
    does: "a malformed pin",
    action: "grimoire.move-pin",
    reason: "invalid-input",
    run: () => changeGrimoirePinAction(sentRequest({ kind: MARKED })),
  },
  {
    does: "malformed pinned passages",
    action: "grimoire.choose-pinned-passages",
    reason: "invalid-input",
    run: () =>
      setGrimoirePinPassagesAction(sentRequest({ grimoireId: MARKED, passageIds: [MARKED] })),
  },
];

describe("refused grimoire actions", () => {
  test.for(REFUSALS)("$does saves $reason", async ({ action, reason, isPlaced, run }) => {
    const found = await place();

    await expect(run(found)).resolves.toMatchObject({ kind: "problem" });
    await expect(takeSavedActions(found.owner)).resolves.toStrictEqual([
      savedAction(action, "refused", reason, isPlaced ? { grimoireId: found.grimoireId } : {}),
    ]);
    await expect(takeSavedActions(found.member)).resolves.toStrictEqual([]);
    await expect(takeSavedActions(found.outsider)).resolves.toStrictEqual([]);
  });
});
