import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  connectZotero,
  zoteroGoal,
  zoteroPassageOf,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import {
  createZoteroPassageAction,
  saveZoteroPassageSettingsAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { removeZoteroPassage } from "@/server/features/zotero/zotero-passage-writes.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { importZoteroCollection, syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { sharedZoteroGoal, THREE_BOOKS } from "./zotero-sync-test-kit.ts";

describe("access to a Zotero List passage", () => {
  test("only the owner syncs, sets up, removes and imports", async () => {
    const { goal, member, outsiders } = await sharedZoteroGoal({
      items: THREE_BOOKS,
    });
    const { goalId, passageId, collectionKey } = goal;
    const before = await zoteroPassageOf(goal.owner, goal);
    const others = [member, ...outsiders];

    await expect(
      Promise.all(
        others.map(async ({ id }) => ({
          sync: await syncZoteroPassage(id, goalId, passageId),
          settings: await saveZoteroPassageSettings(
            id,
            { goalId, passageId },
            { name: "Taken", checkable: true },
          ),
          remove: await removeZoteroPassage(id, goalId, passageId),
          import: await importZoteroCollection(id, goalId, {
            collectionKey,
            checkable: false,
          }),
        })),
      ),
    ).resolves.toStrictEqual(
      others.map(() => ({
        sync: { kind: "missing" },
        settings: { kind: "missing" },
        remove: { kind: "missing" },
        import: { kind: "missing" },
      })),
    );
    await expect(zoteroPassageOf(goal.owner, goal)).resolves.toStrictEqual(before);

    const username = zoteroUsername();
    await connectZotero(member, username);

    await expect(readZoteroKey(member.id)).resolves.toMatchObject({ username });
    await expect(
      importZoteroCollection(member.id, goalId, {
        collectionKey: await steerZotero(username, {
          kind: "add-collection",
          name: "Mine",
        }),
        checkable: false,
      }),
    ).resolves.toStrictEqual({ kind: "missing" });
  });
});

describe("a Zotero List passage that is gone", () => {
  test("syncing or removing it again refreshes the owner's page", async () => {
    const owner = await testUser();
    const { goalId, passageId } = await zoteroGoal(owner, {
      items: [],
    });
    await removeZoteroPassage(owner.id, goalId, passageId);
    function overview(): ReturnType<typeof readPassages> {
      return readPassages(owner.id, goalId);
    }

    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(syncZoteroPassage(owner.id, goalId, passageId)).resolves.toStrictEqual({
          kind: "missing",
        });
      }),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(overview, async () => {
        await expect(removeZoteroPassage(owner.id, goalId, passageId)).resolves.toStrictEqual({
          kind: "missing",
        });
      }),
    ).resolves.toBe(true);
  });
});

describe("a Zotero List passage's name", () => {
  test("an import refuses a name that is already in use", async () => {
    const owner = await testUser();
    const { goalId, username } = await zoteroGoal(owner, { items: [] });
    await testEssay(owner.id, goalId, "Notes");
    const collectionKey = await steerZotero(username, {
      kind: "add-collection",
      name: "notes",
    });
    await signIn(owner);

    await expect(
      createZoteroPassageAction({ kind: "idle" }, formOf({ goalId, collectionKey })),
    ).resolves.toMatchObject({
      draft: { collectionKey },
      kind: "problem",
      text: t("passages.nameTaken", { goal: "Thesis", passage: "Notes" }),
    });
    expect((await readPassages(owner.id, goalId)).map(({ name }) => name)).toStrictEqual([
      null,
      null,
      null,
      "Reading",
      "Notes",
    ]);
  });

  test("a rename refuses a name that is already in use", async () => {
    const owner = await testUser();
    const goal = await zoteroGoal(owner, { items: [] });
    const { goalId, passageId } = goal;
    await testEssay(owner.id, goalId, "Notes");
    await signIn(owner);

    await expect(
      saveZoteroPassageSettingsAction(formOf({ goalId, passageId, name: "  notes  " })),
    ).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.nameTaken", { goal: "Thesis", passage: "Notes" }),
      field: "name",
    });
    expect((await zoteroPassageOf(owner, goal)).passage.name).toBe("Reading");
  });
});
