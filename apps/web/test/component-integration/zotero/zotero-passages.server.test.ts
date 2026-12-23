// Zotero List passages as their quest sets them up, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// who may do so, and their names.
import { describe, expect, test } from "vitest";
import {
  createZoteroPassageAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import {
  importZoteroCollection,
  syncZoteroPassage,
} from "@/server/features/zotero/zotero-sync.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  connectZotero,
  zoteroGrimoire,
  zoteroPassageOf,
  zoteroUsername,
} from "../../support/zotero/zotero-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import {
  formOf,
  sharedZoteroGrimoire,
  THREE_BOOKS,
} from "./zotero-sync-test-kit.ts";

describe("access to a Zotero List passage", () => {
  test("only the owner syncs, sets up, removes and imports", async () => {
    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: THREE_BOOKS,
    });
    const { questId, listId, collectionKey } = quest;
    const before = await zoteroPassageOf(quest.owner, quest);
    const others = [member, ...outsiders];

    await expect(
      Promise.all(
        others.map(async ({ id }) => ({
          sync: await syncZoteroPassage(id, questId, listId),
          settings: await saveZoteroPassageSettings(
            id,
            { questId, listId },
            { name: "Taken", checkable: true },
          ),
          remove: await removeZoteroPassage(id, questId, listId),
          import: await importZoteroCollection(id, questId, {
            collectionKey,
            checkable: false,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      others.map(() => ({
        sync: "missing",
        settings: "missing",
        remove: "missing",
        import: "missing",
      })),
    );
    await expect(zoteroPassageOf(quest.owner, quest)).resolves.toStrictEqual(
      before,
    );

    // A member's own Zotero connection imports nothing into the quest.
    const username = zoteroUsername();
    await connectZotero(member, username);

    await expect(readZoteroKey(member.id)).resolves.toMatchObject({ username });
    await expect(
      importZoteroCollection(member.id, questId, {
        collectionKey: await steerZotero(username, {
          kind: "add-collection",
          name: "Mine",
        }),
        checkable: false,
      }),
    ).resolves.toBe("missing");
  });
});

describe("a Zotero List passage's name", () => {
  test("an import refuses a name that is already in use", async () => {
    const owner = await testUser();
    const { questId, username } = await zoteroGrimoire(owner, { items: [] });
    const collectionKey = await steerZotero(username, {
      kind: "add-collection",
      name: "tasks",
    });
    await signIn(owner);

    await expect(
      createZoteroPassageAction({}, formOf({ questId, collectionKey })),
    ).resolves.toMatchObject({
      draft: { collectionKey },
      error: "Thesis already has a passage named Tasks.",
    });
    expect(
      (await readPassages(owner.id, questId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas", "Reading"]);
  });

  test("a rename refuses a name that is already in use", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: [] });
    const { questId, listId } = quest;
    await signIn(owner);

    await expect(
      saveZoteroPassageSettingsAction(
        {},
        formOf({ questId, listId, name: "  tasks  " }),
      ),
    ).resolves.toMatchObject({
      draft: { name: "  tasks  " },
      error: "Thesis already has a passage named Tasks.",
    });
    expect((await zoteroPassageOf(owner, quest)).list.name).toBe("Reading");
  });
});
