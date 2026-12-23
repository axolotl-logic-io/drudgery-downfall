// The messages that the Zotero Server Actions answer with when a form or
// button can't do its work.
import { describe, expect, test, vi } from "vitest";
import {
  removeZoteroPassageAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  createZoteroPassageAction,
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { userMessage } from "@/util/shared/app-error.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  type ZoteroGrimoire,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { spyOnErrorLog } from "../errors/error-log-spy.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { formOf, TWO_BOOKS } from "./zotero-sync-test-kit.ts";

// The longest name a list may have.
const PASSAGE_NAME_MAX = 80;
const NAME_PROBLEM = /^name — /u;

async function signedInGrimoire(): Promise<ZoteroGrimoire> {
  const quest = await zoteroGrimoire(await testUser(), { items: TWO_BOOKS });
  await signIn(quest.owner);
  return quest;
}

describe("use_case_storage_unavailable: Zotero buttons", () => {
  test.each([
    ["Sync", syncZoteroPassageAction],
    ["Remove", removeZoteroPassageAction],
    ["Disconnect", disconnectZoteroAction],
  ])(
    "%s tells its user that the storage can't be reached",
    async (_name, act) => {
      const { questId, listId } = await signedInGrimoire();
      const log = spyOnErrorLog();
      const outage = vi.spyOn(getDb(), "transaction").mockRejectedValueOnce(
        Object.assign(new Error("connect ECONNREFUSED"), {
          code: "ECONNREFUSED",
        }),
      );
      try {
        await expect(act(questId, listId)).resolves.toStrictEqual({
          kind: "problem",
          text: userMessage("database-unreachable"),
        });
      } finally {
        outage.mockRestore();
        log.mockRestore();
      }
    },
  );

  test("removing opens the quest, or says that the list was gone already", async () => {
    expect.hasAssertions();

    const { questId, listId } = await signedInGrimoire();
    await expectRedirect(
      () => removeZoteroPassageAction(questId, listId),
      grimoirePath(questId),
    );

    await expect(
      removeZoteroPassageAction(questId, listId),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: ZOTERO_COPY.settings.unavailable,
    });
  });
});

describe("use_case_change_zotero_passage_settings: what the form names", () => {
  test("a name that is too long is the name's problem", async () => {
    const { questId, listId } = await signedInGrimoire();
    const name = "A name".repeat(PASSAGE_NAME_MAX);

    const answer = await saveZoteroPassageSettingsAction(
      {},
      formOf({ questId, listId, name, checkable: "on" }),
    );

    expect(answer.draft).toMatchObject({ name, checkable: "on" });
    expect(answer.error).toMatch(NAME_PROBLEM);
  });

  test("a list that is gone is no longer available", async () => {
    const { questId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(
        {},
        formOf({ questId, listId: crypto.randomUUID(), name: "Reading" }),
      ),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.settings.unavailable });
  });

  test("a new list needs a collection", async () => {
    const { questId } = await signedInGrimoire();

    await expect(
      createZoteroPassageAction({}, formOf({ questId })),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.setup.chooseCollection });
  });
});
