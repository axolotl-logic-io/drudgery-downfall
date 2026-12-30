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
import { type ZoteroGrimoire, zoteroGrimoire } from "#tests/shared/zotero/zotero-test-kit.ts";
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
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import { answerWithTooManyItems, TWO_BOOKS } from "./zotero-sync-test-kit.ts";

async function signedInGrimoire(): Promise<ZoteroGrimoire> {
  const grimoire = await zoteroGrimoire(await testUser(), { items: TWO_BOOKS });
  await signIn(grimoire.owner);
  return grimoire;
}

describe("a Zotero List passage's buttons", () => {
  test.for([
    ["Sync", syncZoteroPassageAction],
    ["Remove", removeZoteroPassageAction],
    ["Disconnect", disconnectZoteroAction],
  ] as const)("%s tells its user that the storage can't be reached", async ([, act]) => {
    const { grimoireId, passageId } = await signedInGrimoire();
    const log = spyOnErrorLog();
    const outage = vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    );
    try {
      await expect(act({ grimoireId, passageId })).resolves.toStrictEqual({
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
      const { username } = await signedInGrimoire();
      await steerZotero(username, { kind: "keep-keys", isKeeping: !revoked });
      spyOnErrorLog();

      await expect(disconnectZoteroAction()).resolves.toStrictEqual({
        kind: "saved",
        revoked,
      });
    },
  );

  test("removing opens the grimoire, or says that the passage was gone already", async () => {
    const { grimoireId, passageId } = await signedInGrimoire();
    await expectRedirect(
      () => removeZoteroPassageAction({ grimoireId, passageId }),
      grimoirePath(grimoireId),
    );

    await expect(removeZoteroPassageAction({ grimoireId, passageId })).resolves.toStrictEqual({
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
    const { grimoireId, passageId } = await signedInGrimoire();

    await expect(
      changeZoteroReferenceAction({
        grimoireId,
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
    ["too long", "A".repeat(PASSAGE_WORD_MAX + 1), "Use a shorter name, of at most 80 characters."],
    ["blank", " ", "A passage needs a name."],
    ["on two lines", "Floods\nDroughts", "Keep the passage name on one line."],
  ] as const)("a name that is %s is the name's problem", async ([, name, text]) => {
    const { grimoireId, passageId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(formOf({ grimoireId, passageId, name, checkable: "on" })),
    ).resolves.toMatchObject({
      kind: "problem",
      text,
      field: "name",
    });
  });

  test("a passage that is gone is no longer available", async () => {
    const { grimoireId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(
        formOf({ grimoireId, passageId: crypto.randomUUID(), name: "Reading" }),
      ),
    ).resolves.toMatchObject({ kind: "problem", text: t("zotero.settings.unavailable") });
  });

  test("a new passage needs a collection", async () => {
    const { grimoireId } = await signedInGrimoire();

    await expect(
      createZoteroPassageAction({ kind: "idle" }, formOf({ grimoireId })),
    ).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.setup.chooseCollection"),
    });
  });

  test("a grimoire that isn't the user's is no longer available", async () => {
    const { grimoireId, collectionKey } = await signedInGrimoire();
    await signIn(await testUser());

    await expect(
      createZoteroPassageAction({ kind: "idle" }, formOf({ grimoireId, collectionKey })),
    ).resolves.toMatchObject({ kind: "problem", text: t("grimoire.unavailable") });
    await expect(
      connectZoteroAction({ kind: "idle" }, formOf({ grimoireId, section: "zotero" })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("grimoire.unavailable") });
  });

  test("connecting says when Zotero doesn't answer", async () => {
    const { grimoireId } = await signedInGrimoire();
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("fetch failed"));

    await expect(
      connectZoteroAction({ kind: "idle" }, formOf({ grimoireId, section: "zotero" })),
    ).resolves.toStrictEqual({ kind: "problem", text: t("zotero.setup.connectUnavailable") });
  });

  test("a new passage says why its collection can't be read", async () => {
    const { grimoireId, collectionKey, username } = await signedInGrimoire();
    spyOnErrorLog();
    const form = formOf({ grimoireId, collectionKey });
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
    const { owner, grimoireId, collectionKey, username } = await signedInGrimoire();
    await steerZotero(username, { kind: "revoke-keys" });

    await expectRedirect(
      () => createZoteroPassageAction({ kind: "idle" }, formOf({ grimoireId, collectionKey })),
      `${grimoirePath(grimoireId, "zotero")}&zotero=access-ended`,
    );

    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
  });
});

describe("input that no Zotero form or button sends", () => {
  test("a form answers with a problem", async () => {
    await signIn(await testUser());
    const form = formOf({ grimoireId: "not-an-id" });

    await expect(connectZoteroAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "problem",
      text: t("grimoire.unavailable"),
    });
    await expect(createZoteroPassageAction({ kind: "idle" }, form)).resolves.toMatchObject({
      kind: "problem",
      text: t("grimoire.unavailable"),
    });
    await expect(saveZoteroPassageSettingsAction(form)).resolves.toMatchObject({
      kind: "problem",
      text: t("zotero.settings.unavailable"),
    });
  });

  test("a button answers with a problem", async () => {
    const { grimoireId, passageId } = await signedInGrimoire();
    const problem = { kind: "problem", text: t("zotero.settings.unavailable") };

    await expect(
      syncZoteroPassageAction(sentRequest({ grimoireId, passageId: "not-an-id" })),
    ).resolves.toStrictEqual(problem);
    await expect(
      removeZoteroPassageAction(sentRequest({ grimoireId, passageId: "not-an-id" })),
    ).resolves.toStrictEqual(problem);
    await expect(
      changeZoteroReferenceAction({
        grimoireId,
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
    const { owner } = await zoteroGrimoire(await testUser(), {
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
