// The messages that the Zotero Server Actions answer with when a form or
// button can't do its work.
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { withOtherSessionSecret } from "#tests/runners/vitest/server/shared/session-secret-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  type ZoteroGrimoire,
  zoteroGrimoire,
} from "#tests/shared/zotero/zotero-test-kit.ts";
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
import { PASSAGE_WORD_MAX } from "@/constants/features/passages/passages.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { ZOTERO_REFERENCE_ID } from "@/domain/features/zotero/zotero.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { userMessage } from "@/util/shared/app-error.ts";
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
  ] as const)(
    "%s tells its user that the storage can't be reached",
    async ([, act]) => {
      const { grimoireId, passageId } = await signedInGrimoire();
      const log = spyOnErrorLog();
      const outage = vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
        Object.assign(new Error("connect ECONNREFUSED"), {
          code: "ECONNREFUSED",
        }),
      );
      try {
        await expect(act(grimoireId, passageId)).resolves.toStrictEqual({
          kind: "problem",
          text: userMessage("database-unreachable"),
        });
      } finally {
        outage.mockRestore();
        log.mockRestore();
      }
    },
  );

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
      () => removeZoteroPassageAction(grimoireId, passageId),
      grimoirePath(grimoireId),
    );

    await expect(
      removeZoteroPassageAction(grimoireId, passageId),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ZOTERO_COPY.settings.unavailable,
    });
  });
});

describe("a reference that left its passage", () => {
  test.for([
    ["checkmark", { kind: "mark", checked: true }],
    ["burial", { kind: "bury", buried: true }],
    ["move", { kind: "move", before: undefined }],
  ] as const)("a %s says that the references changed", async ([, change]) => {
    const { grimoireId, passageId } = await signedInGrimoire();

    await expect(
      changeZoteroReferenceAction(grimoireId, passageId, {
        ...change,
        id: ZOTERO_REFERENCE_ID.parse(crypto.randomUUID()),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ZOTERO_COPY.list.referenceGone,
    });
  });
});

describe("a Zotero List passage's forms", () => {
  test.for([
    [
      "too long",
      "A".repeat(PASSAGE_WORD_MAX + 1),
      "Use a shorter name, of at most 80 characters.",
    ],
    ["blank", " ", "A passage needs a name."],
    ["on two lines", "Floods\nDroughts", "Keep the passage name on one line."],
  ] as const)(
    "a name that is %s is the name's problem",
    async ([, name, nameProblem]) => {
      const { grimoireId, passageId } = await signedInGrimoire();

      await expect(
        saveZoteroPassageSettingsAction(
          formOf({ grimoireId, passageId, name, checkable: "on" }),
        ),
      ).resolves.toMatchObject({
        draft: { name, checkable: "on" },
        nameProblem,
      });
    },
  );

  test("a passage that is gone is no longer available", async () => {
    const { grimoireId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(
        formOf({ grimoireId, passageId: crypto.randomUUID(), name: "Reading" }),
      ),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.settings.unavailable });
  });

  test("a new passage needs a collection", async () => {
    const { grimoireId } = await signedInGrimoire();

    await expect(
      createZoteroPassageAction({}, formOf({ grimoireId })),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.setup.chooseCollection });
  });

  test("a grimoire that isn't the user's is no longer available", async () => {
    const { grimoireId, collectionKey } = await signedInGrimoire();
    await signIn(await testUser());

    await expect(
      createZoteroPassageAction({}, formOf({ grimoireId, collectionKey })),
    ).resolves.toMatchObject({ error: GRIMOIRE_COPY.unavailable });
    await expect(
      connectZoteroAction({}, formOf({ grimoireId, section: "zotero" })),
    ).resolves.toStrictEqual({ error: GRIMOIRE_COPY.unavailable });
  });

  test("connecting says when Zotero doesn't answer", async () => {
    const { grimoireId } = await signedInGrimoire();
    spyOnErrorLog();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("fetch failed"),
    );

    await expect(
      connectZoteroAction({}, formOf({ grimoireId, section: "zotero" })),
    ).resolves.toStrictEqual({ error: ZOTERO_COPY.setup.connectUnavailable });
  });

  test("a new passage says why its collection can't be read", async () => {
    const { grimoireId, collectionKey, username } = await signedInGrimoire();
    spyOnErrorLog();
    const form = formOf({ grimoireId, collectionKey });
    await steerZotero(username, { kind: "fail", isFailing: true });

    await expect(createZoteroPassageAction({}, form)).resolves.toMatchObject({
      error: ZOTERO_COPY.setup.importProblems["zotero-unavailable"],
    });

    await steerZotero(username, { kind: "fail", isFailing: false });
    answerWithTooManyItems();

    await expect(createZoteroPassageAction({}, form)).resolves.toMatchObject({
      error: ZOTERO_COPY.setup.importProblems["collection-too-large"],
    });

    await steerZotero(username, { kind: "delete-collection", collectionKey });

    await expect(createZoteroPassageAction({}, form)).resolves.toMatchObject({
      error: ZOTERO_COPY.setup.importProblems["collection-missing"],
    });
  });

  test("a new passage whose access ended returns to setup, which says so", async () => {
    const { owner, grimoireId, collectionKey, username } =
      await signedInGrimoire();
    await steerZotero(username, { kind: "revoke-keys" });

    await expectRedirect(
      () =>
        createZoteroPassageAction({}, formOf({ grimoireId, collectionKey })),
      `${grimoirePath(grimoireId, "zotero")}&zotero=access-ended`,
    );

    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();
  });
});

describe("input that no Zotero form or button sends", () => {
  const { unavailable } = ZOTERO_COPY.settings;

  test("a form answers with a problem", async () => {
    await signIn(await testUser());
    const form = formOf({ grimoireId: "not-an-id" });

    await expect(connectZoteroAction({}, form)).resolves.toStrictEqual({
      error: GRIMOIRE_COPY.unavailable,
    });
    await expect(createZoteroPassageAction({}, form)).resolves.toMatchObject({
      error: GRIMOIRE_COPY.unavailable,
    });
    await expect(saveZoteroPassageSettingsAction(form)).resolves.toMatchObject({
      error: unavailable,
    });
  });

  test("a button answers with a problem", async () => {
    const { grimoireId, passageId } = await signedInGrimoire();
    const problem = { kind: "problem", text: unavailable };

    await expect(
      syncZoteroPassageAction(grimoireId, "not-an-id"),
    ).resolves.toStrictEqual(problem);
    await expect(
      removeZoteroPassageAction(grimoireId, "not-an-id"),
    ).resolves.toStrictEqual(problem);
    await expect(
      changeZoteroReferenceAction(grimoireId, passageId, {
        kind: "mark",
        id: "not-an-id",
        checked: true,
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
      // The other secret signs the session too.
      await signIn(owner);

      await expect(disconnectZoteroAction()).resolves.toStrictEqual({
        kind: "problem",
        text: ZOTERO_COPY.setup.reconnectFirst,
      });
    });
  });
});
