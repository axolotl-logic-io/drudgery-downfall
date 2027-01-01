import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { withOtherSessionSecret } from "#tests/runners/vitest/server/shared/session-secret-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { type ZoteroGoal, zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  changeZoteroReferenceAction,
  removeZoteroPassageAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";
import { MOST_ZOTERO_OBJECTS } from "@/shared/constants/zotero.ts";
import { goalPath, zoteroSetupPath } from "@/shared/features/goals/goal-path.ts";
import { answerWithTooManyItems, TWO_BOOKS } from "./zotero-sync-test-kit.ts";

async function signedInGoal(): Promise<ZoteroGoal> {
  const goal = await zoteroGoal(await testUser(), { items: TWO_BOOKS });
  await signIn(goal.owner);
  return goal;
}

describe("a Zotero List passage's buttons", () => {
  test.for([
    ["Sync", syncZoteroPassageAction],
    ["Remove", removeZoteroPassageAction],
    ["Disconnect", disconnectZoteroAction],
  ] as const)("%s tells its user that the storage can't be reached", async ([, act]) => {
    const { goalId, passageId } = await signedInGoal();
    const log = spyOnErrorLog();
    const outage = vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    );
    try {
      await expect(act({ goalId, passageId })).resolves.toStrictEqual({
        kind: "problem",
        text: t("problems.cases.database-unreachable"),
      });
    } finally {
      outage.mockRestore();
      log.mockRestore();
    }
  });

  test.for([true, false])(
    "disconnecting says whether Zotero revoked the key: %s",
    async (revoked) => {
      const { username } = await signedInGoal();
      await steerZotero(username, { kind: "keep-keys", isKeeping: !revoked });
      spyOnErrorLog();

      await expect(disconnectZoteroAction()).resolves.toStrictEqual({
        kind: "saved",
        revoked,
      });
    },
  );

  test("removing opens the goal, or says that the passage was gone already", async () => {
    const { goalId, passageId } = await signedInGoal();
    await expectRedirect(() => removeZoteroPassageAction({ goalId, passageId }), goalPath(goalId));

    await expect(removeZoteroPassageAction({ goalId, passageId })).resolves.toStrictEqual({
      kind: "problem",
      text: t("zotero.settings.unavailable"),
    });
  });
});

describe("a reference that left its passage", () => {
  test.for([
    ["checkmark", { kind: "mark", checked: true }],
    ["move", { kind: "move", before: undefined }],
  ] as const)("a %s says that the references changed", async ([, change]) => {
    const { goalId, passageId } = await signedInGoal();

    await expect(
      changeZoteroReferenceAction({
        goalId,
        passageId,
        change: {
          ...change,
          id: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
        },
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("zotero.list.referenceGone"),
    });
  });
});

describe("a Zotero List passage's forms", () => {
  test.for([
    ["too long", "A".repeat(PASSAGE_WORD_MAX + 1), "tooLong"],
    ["blank", " ", "missing"],
    ["on two lines", "Floods\nDroughts", "multiLine"],
  ] as const)("a name that is %s is the name's problem", async ([, name, problem]) => {
    const { goalId, passageId } = await signedInGoal();

    await expect(
      saveZoteroPassageSettingsAction(formOf({ goalId, passageId, name, checkable: "on" })),
    ).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.nameProblem", { problem, max: PASSAGE_WORD_MAX }),
      field: "name",
    });
  });

  test("a passage that is gone is no longer available", async () => {
    const { goalId } = await signedInGoal();

    await expect(
      saveZoteroPassageSettingsAction(
        formOf({ goalId, passageId: crypto.randomUUID(), name: "Reading" }),
      ),
    ).resolves.toMatchObject({ kind: "problem", text: t("zotero.settings.unavailable") });
  });

  test("a new passage needs a collection", async () => {
    const { goalId } = await signedInGoal();

    await expect(
      createZoteroPassageAction({ kind: "idle" }, formOf({ goalId })),
    ).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.setup.chooseCollection"),
    });
  });

  test("a goal that isn't the user's is no longer available", async () => {
    const { goalId, collectionKey } = await signedInGoal();
    await signIn(await testUser());

    await expect(
      createZoteroPassageAction({ kind: "idle" }, formOf({ goalId, collectionKey })),
    ).resolves.toMatchObject({ kind: "problem", text: t("goal.unavailable") });
    await expect(
      connectZoteroAction({ kind: "idle" }, formOf({ goalId, section: "zotero" })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("goal.unavailable") });
  });

  test("connecting says when Zotero doesn't answer", async () => {
    const { goalId } = await signedInGoal();
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("fetch failed"));

    await expect(
      connectZoteroAction({ kind: "idle" }, formOf({ goalId, section: "zotero" })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("zotero.setup.connectUnavailable") });
  });

  test("a new passage says why its collection can't be read", async () => {
    const { goalId, collectionKey, username } = await signedInGoal();
    spyOnErrorLog();
    const form = formOf({ goalId, collectionKey });
    await steerZotero(username, { kind: "fail", isFailing: true });

    await expect(createZoteroPassageAction({ kind: "idle" }, form)).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.setup.importProblems.zotero-unavailable"),
    });

    await steerZotero(username, { kind: "fail", isFailing: false });
    answerWithTooManyItems();

    await expect(createZoteroPassageAction({ kind: "idle" }, form)).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.setup.importProblems.collection-too-large", {
        max: MOST_ZOTERO_OBJECTS,
      }),
    });

    await steerZotero(username, { kind: "delete-collection", collectionKey });

    await expect(createZoteroPassageAction({ kind: "idle" }, form)).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.setup.importProblems.collection-missing"),
    });
  });

  test("a new passage whose access ended returns to setup, which says so", async () => {
    const { owner, goalId, collectionKey, username } = await signedInGoal();
    await steerZotero(username, { kind: "revoke-keys" });

    await expectRedirect(
      () => createZoteroPassageAction({ kind: "idle" }, formOf({ goalId, collectionKey })),
      `${zoteroSetupPath(goalId)}&zotero=access-ended`,
    );

    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
  });
});

describe("input that no Zotero form or button sends", () => {
  test("a form answers with a problem", async () => {
    await signIn(await testUser());
    const form = formOf({ goalId: "not-an-id" });

    await expect(connectZoteroAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "problem",
      text: t("goal.unavailable"),
    });
    await expect(createZoteroPassageAction({ kind: "idle" }, form)).resolves.toMatchObject({
      kind: "problem",
      text: t("goal.unavailable"),
    });
    await expect(saveZoteroPassageSettingsAction(form)).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.settings.unavailable"),
    });
  });

  test("a button answers with a problem", async () => {
    const { goalId, passageId } = await signedInGoal();
    const problem = { kind: "problem", text: t("zotero.settings.unavailable") };

    await expect(
      syncZoteroPassageAction(sentRequest({ goalId, passageId: "not-an-id" })),
    ).resolves.toStrictEqual(problem);
    await expect(
      removeZoteroPassageAction(sentRequest({ goalId, passageId: "not-an-id" })),
    ).resolves.toStrictEqual(problem);
    await expect(
      changeZoteroReferenceAction({
        goalId,
        passageId,
        change: {
          kind: "mark",
          id: "not-an-id",
          checked: true,
        },
      }),
    ).resolves.toStrictEqual(problem);
  });
});

describe("a stored key that the site can't open", () => {
  test("disconnecting tells its user to connect again first", async () => {
    const { owner } = await zoteroGoal(await testUser(), {
      items: TWO_BOOKS,
    });
    spyOnErrorLog();
    await withOtherSessionSecret(async () => {
      await signIn(owner);

      await expect(disconnectZoteroAction()).resolves.toStrictEqual({
        kind: "problem",
        text: t("zotero.setup.reconnectFirst"),
      });
    });
  });
});
