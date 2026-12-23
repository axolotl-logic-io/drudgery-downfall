// The messages that the Zotero Server Actions answer with when a form or
// button can't do its work.
import { describe, expect, test, vi } from "vitest";
import {
  discardZoteroChangesAction,
  removeZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  disconnectZoteroAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { userMessage } from "@/shared/errors/app-error.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  type ZoteroGrimoire,
  zoteroGrimoire,
} from "../../support/zotero/zotero-test-kit.ts";
import { spyOnErrorLog } from "../errors/error-log-spy.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { READ, TWO_BOOKS } from "./zotero-sync-test-kit.ts";

// The longest name a list may have.
const PASSAGE_NAME_MAX = 80;
const NAME_PROBLEM = /^name — /u;

async function signedInGrimoire(): Promise<ZoteroGrimoire> {
  const quest = await zoteroGrimoire(await testUser(), {
    items: TWO_BOOKS,
    tag: READ,
  });
  await signIn(quest.owner);
  return quest;
}

function settingsForm(fields: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, value);
  }
  return form;
}

describe("use_case_storage_unavailable: Zotero buttons", () => {
  test.each([
    ["Discard", discardZoteroChangesAction],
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
          ok: false,
          message: userMessage("database-unreachable"),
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
      ok: false,
      message: ZOTERO_COPY.settings.unavailable,
    });
  });

  test("discarding says that the changes are gone", async () => {
    const { questId, listId } = await signedInGrimoire();

    await expect(
      discardZoteroChangesAction(questId, listId),
    ).resolves.toStrictEqual({
      ok: true,
      message: ZOTERO_COPY.settings.discarded,
    });
  });
});

describe("use_case_change_zotero_checkmark_tag: what the form names", () => {
  test("a name that is too long is the name's problem, not the tag's", async () => {
    const { questId, listId } = await signedInGrimoire();
    const name = "A name".repeat(PASSAGE_NAME_MAX);

    const answer = await saveZoteroPassageSettingsAction(
      {},
      settingsForm({ questId, listId, name, checkable: "on", tag: READ }),
    );

    expect(answer.draft).toMatchObject({ name });
    expect(answer.error).toMatch(NAME_PROBLEM);
  });

  test("a list that can't be named is no longer available", async () => {
    const { questId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(
        {},
        settingsForm({ questId, listId: "gone", name: "Reading" }),
      ),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.settings.unavailable });
  });

  test("a checkable list needs a tag it can use", async () => {
    const { questId, listId } = await signedInGrimoire();

    await expect(
      saveZoteroPassageSettingsAction(
        {},
        settingsForm({
          questId,
          listId,
          name: "Reading",
          checkable: "on",
          tag: "",
        }),
      ),
    ).resolves.toMatchObject({ error: ZOTERO_COPY.setup.tagProblem });
  });
});
