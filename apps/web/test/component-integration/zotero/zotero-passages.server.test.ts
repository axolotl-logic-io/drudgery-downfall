// Zotero List passages as their grimoire sets them up, against the test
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
import { formOf } from "../test-database/form-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { sharedZoteroGrimoire, THREE_BOOKS } from "./zotero-sync-test-kit.ts";

describe("access to a Zotero List passage", () => {
  test("only the owner syncs, sets up, removes and imports", async () => {
    const { grimoire, member, outsiders } = await sharedZoteroGrimoire({
      items: THREE_BOOKS,
    });
    const { grimoireId, passageId, collectionKey } = grimoire;
    const before = await zoteroPassageOf(grimoire.owner, grimoire);
    const others = [member, ...outsiders];

    await expect(
      Promise.all(
        others.map(async ({ id }) => ({
          sync: await syncZoteroPassage(id, grimoireId, passageId),
          settings: await saveZoteroPassageSettings(
            id,
            { grimoireId, passageId },
            { name: "Taken", checkable: true },
          ),
          remove: await removeZoteroPassage(id, grimoireId, passageId),
          import: await importZoteroCollection(id, grimoireId, {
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
    await expect(
      zoteroPassageOf(grimoire.owner, grimoire),
    ).resolves.toStrictEqual(before);

    // A member's own Zotero connection imports nothing into the grimoire.
    const username = zoteroUsername();
    await connectZotero(member, username);

    await expect(readZoteroKey(member.id)).resolves.toMatchObject({ username });
    await expect(
      importZoteroCollection(member.id, grimoireId, {
        collectionKey: await steerZotero(username, {
          kind: "add-collection",
          name: "Mine",
        }),
        checkable: false,
      }),
    ).resolves.toBe("missing");
  });
});

describe("a Zotero List passage that is gone", () => {
  // Another tab can still show the passage after this one removed it.
  test("syncing or removing it again refreshes the owner's page", async () => {
    const owner = await testUser();
    const { grimoireId, passageId } = await zoteroGrimoire(owner, {
      items: [],
    });
    await removeZoteroPassage(owner.id, grimoireId, passageId);
    function overview(): ReturnType<typeof readPassages> {
      return readPassages(owner.id, grimoireId);
    }

    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(
          syncZoteroPassage(owner.id, grimoireId, passageId),
        ).resolves.toBe("missing");
      }),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(
          removeZoteroPassage(owner.id, grimoireId, passageId),
        ).resolves.toBe("missing");
      }),
    ).resolves.toBe(true);
  });
});

describe("a Zotero List passage's name", () => {
  test("an import refuses a name that is already in use", async () => {
    const owner = await testUser();
    const { grimoireId, username } = await zoteroGrimoire(owner, { items: [] });
    const collectionKey = await steerZotero(username, {
      kind: "add-collection",
      name: "tasks",
    });
    await signIn(owner);

    await expect(
      createZoteroPassageAction({}, formOf({ grimoireId, collectionKey })),
    ).resolves.toMatchObject({
      draft: { collectionKey },
      error: "Thesis already has a passage named Tasks.",
    });
    expect(
      (await readPassages(owner.id, grimoireId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas", "Reading"]);
  });

  test("a rename refuses a name that is already in use", async () => {
    const owner = await testUser();
    const grimoire = await zoteroGrimoire(owner, { items: [] });
    const { grimoireId, passageId } = grimoire;
    await signIn(owner);

    await expect(
      saveZoteroPassageSettingsAction(
        {},
        formOf({ grimoireId, passageId, name: "  tasks  " }),
      ),
    ).resolves.toMatchObject({
      draft: { name: "  tasks  " },
      error: "Thesis already has a passage named Tasks.",
    });
    expect((await zoteroPassageOf(owner, grimoire)).passage.name).toBe(
      "Reading",
    );
  });
});
