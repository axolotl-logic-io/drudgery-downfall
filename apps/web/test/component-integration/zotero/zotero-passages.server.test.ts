// Zotero List passages as their quest shows and sets them up, against the test
// database and the run's fake Zotero (test/support/zotero/fake-zotero.ts):
// who in the quest may do what, their names and their checkmark tags.
import { describe, expect, test } from "vitest";
import {
  createZoteroPassageAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/zotero/zotero-setup-actions.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readZoteroKey } from "@/server/db/features/zotero/zotero-key-reads.ts";
import { readZoteroPassage } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import {
  discardZoteroChanges,
  removeZoteroPassage,
} from "@/server/db/features/zotero/zotero-passage-writes.ts";
import { saveZoteroPassageSettings } from "@/server/db/features/zotero/zotero-settings-writes.ts";
import {
  importZoteroCollection,
  syncZoteroPassage,
} from "@/server/zotero/zotero-sync.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  addZoteroCollection,
  zoteroTagWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  connectZotero,
  fakeZoteroOrigin,
  zoteroAccount,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { sharedZoteroGrimoire } from "./zotero-access-test-kit.ts";
import {
  mark,
  READ,
  referenceBy,
  sync,
  THREE_BOOKS,
  tagsOf,
} from "./zotero-sync-test-kit.ts";

describe("access to a Zotero List passage", () => {
  test("the quest's members share marks; only the owner configures and syncs", async () => {
    expect.hasAssertions();

    const { quest, member, outsiders } = await sharedZoteroGrimoire({
      items: THREE_BOOKS,
      tag: READ,
    });
    const { owner } = quest;
    const where = { questId: quest.questId, listId: quest.listId };
    const emma = referenceBy(await zoteroPassageOf(owner, quest), "Austen");

    await expect(
      doesWriteExpireRead(
        () => zoteroPassageOf(owner, quest),
        async () => {
          await expect(mark(member, quest, emma.id, true)).resolves.toBe(
            "saved",
          );
        },
      ),
    ).resolves.toBe(true);

    const seen = await zoteroPassageOf(owner, quest);

    expect(referenceBy(seen, "Austen").pending).toBe(true);
    expect(
      referenceBy(await zoteroPassageOf(member, quest), "Austen").pending,
    ).toBe(true);

    await expect(
      Promise.all(
        outsiders.map(async (outsider) => ({
          list: await readZoteroPassage(
            outsider.id,
            quest.questId,
            quest.listId,
          ),
          mark: await mark(outsider, quest, emma.id, false),
        })),
      ),
    ).resolves.toStrictEqual(
      outsiders.map(() => ({ list: undefined, mark: "missing" })),
    );

    // A member may mark but not sync, set up, discard or remove the list.
    const others = [member, ...outsiders];

    await expect(
      Promise.all(
        others.map(async (user) => ({
          sync: await syncZoteroPassage(user.id, quest.questId, quest.listId),
          settings: await saveZoteroPassageSettings(user.id, where, {
            name: "Taken",
            checkmarkTag: undefined,
          }),
          discard: await discardZoteroChanges(
            user.id,
            quest.questId,
            quest.listId,
          ),
          remove: await removeZoteroPassage(
            user.id,
            quest.questId,
            quest.listId,
          ),
          import: await importZoteroCollection(user.id, quest.questId, {
            collectionKey: quest.collectionKey,
            checkmarkTag: undefined,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      others.map(() => ({
        sync: "missing",
        settings: "missing",
        discard: "missing",
        remove: "missing",
        // None of them connected Zotero.
        import: "access-ended",
      })),
    );
    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), quest.account.zoteroUserId),
    ).resolves.toStrictEqual([]);
    expect((await zoteroPassageOf(owner, quest)).pending).toBe(1);

    // A member's own Zotero connection imports nothing into the quest.
    const theirs = await zoteroAccount();
    await connectZotero(member, theirs, false);

    expect((await readZoteroKey(member.id))?.zoteroUserId).toBe(
      theirs.zoteroUserId,
    );
    await expect(
      importZoteroCollection(member.id, quest.questId, {
        collectionKey: await addZoteroCollection(
          fakeZoteroOrigin(),
          theirs.zoteroUserId,
          "Mine",
        ),
        checkmarkTag: undefined,
      }),
    ).resolves.toBe("missing");
  });
});

describe("a Zotero List passage's name", () => {
  test("an import refuses a name that is already in use", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: [] });
    const collectionKey = await addZoteroCollection(
      fakeZoteroOrigin(),
      quest.account.zoteroUserId,
      "tasks",
    );
    await signIn(owner);
    const form = new FormData();
    form.set("questId", quest.questId);
    form.set("collectionKey", collectionKey);

    await expect(createZoteroPassageAction({}, form)).resolves.toMatchObject({
      draft: { collectionKey },
      error: "Thesis already has a passage named Tasks.",
    });
    expect(
      (await readPassages(owner.id, quest.questId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas", "Reading"]);
  });

  test("a rename refuses a name that is already in use", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, { items: [] });
    await signIn(owner);
    const form = new FormData();
    form.set("questId", quest.questId);
    form.set("listId", quest.listId);
    form.set("name", "  tasks  ");

    await expect(
      saveZoteroPassageSettingsAction({}, form),
    ).resolves.toMatchObject({
      draft: { name: "  tasks  " },
      error: "Thesis already has a passage named Tasks.",
    });
    expect((await zoteroPassageOf(owner, quest)).list.name).toBe("Reading");
  });
});

describe("use_case_change_zotero_checkmark_tag", () => {
  test("accepts a checkmark tag named invalid and reads its checkmarks after Sync", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma"), tags: [{ tag: "invalid" }] },
      ],
      tag: READ,
    });
    await signIn(owner);
    const form = new FormData();
    form.set("questId", quest.questId);
    form.set("listId", quest.listId);
    form.set("name", "Reading");
    form.set("checkable", "on");
    form.set("tag", "invalid");

    await saveZoteroPassageSettingsAction({}, form);

    expect((await zoteroPassageOf(owner, quest)).checkmarkTag).toBe("invalid");
    await expect(sync(quest)).resolves.toBe("synced");
    expect(
      referenceBy(await zoteroPassageOf(owner, quest), "Austen").checked,
    ).toBe(true);
  });

  test("changing the tag waits for pending changes and leaves Zotero alone", async () => {
    const owner = await testUser();
    const quest = await zoteroGrimoire(owner, {
      items: [
        { bib: bookBib("Austen, Jane", "Emma"), tags: [{ tag: READ }] },
        { bib: bookBib("Zola, Émile", "Germinal"), tags: [{ tag: "cited" }] },
      ],
      tag: READ,
    });
    const where = { questId: quest.questId, listId: quest.listId };
    const zotero = await zoteroPassageOf(owner, quest);
    await mark(owner, quest, referenceBy(zotero, "Zola").id, true);

    await expect(
      saveZoteroPassageSettings(owner.id, where, {
        name: "Reading",
        checkmarkTag: "cited",
      }),
    ).resolves.toBe("pending");
    await expect(
      discardZoteroChanges(owner.id, quest.questId, quest.listId),
    ).resolves.toBe("discarded");
    expect((await zoteroPassageOf(owner, quest)).pending).toBe(0);
    await expect(
      saveZoteroPassageSettings(owner.id, where, {
        name: "Reading",
        checkmarkTag: "cited",
      }),
    ).resolves.toBe("saved");

    // Until a sync reads the new tag, the list shows no checkmarks.
    const saved = await zoteroPassageOf(owner, quest);

    expect(saved).toMatchObject({
      checkmarkTag: "cited",
      checkmarksShown: false,
      markable: false,
    });
    await expect(
      mark(owner, quest, referenceBy(saved, "Zola").id, false),
    ).resolves.toBe("closed");
    await expect(
      zoteroTagWrites(fakeZoteroOrigin(), quest.account.zoteroUserId),
    ).resolves.toStrictEqual([]);
    await expect(sync(quest)).resolves.toBe("synced");

    const read = await zoteroPassageOf(owner, quest);

    expect(read.markable).toBe(true);
    expect(read.references.map(({ checked }) => checked)).toStrictEqual([
      false,
      true,
    ]);

    // Turning Checkable off removes the checkmarks.
    await expect(
      saveZoteroPassageSettings(owner.id, where, {
        name: "Reading",
        checkmarkTag: undefined,
      }),
    ).resolves.toBe("saved");
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      checkmarkTag: undefined,
      checkmarksShown: false,
    });
    await expect(tagsOf(quest, quest.itemKeys[1] ?? "")).resolves.toStrictEqual(
      ["cited"],
    );

    // A tag needs a connection that may change the library.
    await connectZotero(owner, quest.account, false);

    await expect(
      saveZoteroPassageSettings(owner.id, where, {
        name: "Reading",
        checkmarkTag: READ,
      }),
    ).resolves.toBe("needs-write");
  });
});
