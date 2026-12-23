// Zotero writes that meet each other in the database: each test holds a row
// until the writes wait for it, and then lets them go on.
import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { saveZoteroNote } from "@/server/features/zotero/zotero-note-writes.ts";
import { discardZoteroChanges } from "@/server/features/zotero/zotero-passage-writes.ts";
import { saveZoteroPassageSettings } from "@/server/features/zotero/zotero-settings-writes.ts";
import { getDb, type Transaction } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import {
  lockGrimoire,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import {
  deleteZoteroItem,
  holdZoteroItems,
  releaseZoteroItems,
  zoteroItemsHeld,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";
import { sharedZoteroGrimoire } from "./zotero-access-test-kit.ts";
import {
  authorsOf,
  mark,
  move,
  notesOn,
  READ,
  referenceBy,
  sync,
  TWO_BOOKS,
  writeNote,
} from "./zotero-sync-test-kit.ts";

async function holdPassage(
  tx: Transaction,
  { listId }: ZoteroGrimoire,
): Promise<void> {
  await tx
    .select({ id: zoteroPassages.listId })
    .from(zoteroPassages)
    .where(eq(zoteroPassages.listId, listId))
    .for("update");
}

async function holdReference(
  tx: Transaction,
  referenceId: string,
): Promise<void> {
  await tx
    .select({ id: zoteroReferences.id })
    .from(zoteroReferences)
    .where(eq(zoteroReferences.id, referenceId))
    .for("update");
}

function saved(value: unknown): PromiseSettledResult<unknown> {
  return { status: "fulfilled", value };
}

describe("changes to a Zotero List passage at the same time", () => {
  test("a mark that a discard waits for is discarded", async () => {
    const { quest, member } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
      tag: READ,
    });
    const { owner, questId, listId } = quest;
    const { id } = referenceBy(await zoteroPassageOf(owner, quest), "Zola");
    await mark(owner, quest, id, true);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdReference(tx, id);
          await startWrites();
        },
        () => mark(member, quest, id, true),
        () => discardZoteroChanges(owner.id, questId, listId),
      ),
    ).resolves.toStrictEqual([saved("saved"), saved("discarded")]);
    expect((await zoteroPassageOf(owner, quest)).pending).toBe(0);
  });

  test("an edit of a note that a discard drops finds no note", async () => {
    const { quest, member } = await sharedZoteroGrimoire({
      items: TWO_BOOKS,
      tag: READ,
    });
    const { owner, questId, listId } = quest;
    await writeNote(member, quest, { author: "Zola" }, "Mining");
    const { id, notes } = referenceBy(
      await zoteroPassageOf(owner, quest),
      "Zola",
    );
    await mark(owner, quest, id, true);
    const where = { questId, listId, referenceId: id, noteId: notes[0]?.id };

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdReference(tx, id);
          await startWrites();
        },
        () => discardZoteroChanges(owner.id, questId, listId),
        () => saveZoteroNote(member.id, where, "Strikes"),
      ),
    ).resolves.toStrictEqual([saved("discarded"), saved("missing")]);
    await expect(notesOn(quest, "Zola")).resolves.toStrictEqual([]);
  });

  test("a sync that waits for a discard sends nothing", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      tag: READ,
    });
    const { owner, questId, listId } = quest;
    const { id } = referenceBy(await zoteroPassageOf(owner, quest), "Zola");
    await mark(owner, quest, id, true);
    await writeNote(owner, quest, { author: "Zola" }, "Mining");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, quest);
          await startWrites();
        },
        () => discardZoteroChanges(owner.id, questId, listId),
        () => sync(quest),
      ),
    ).resolves.toStrictEqual([saved("discarded"), saved("synced")]);
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      pending: 0,
      lastSync: { kind: "synced", sent: 0, notesSent: 0 },
    });
  });

  test("a member removed while their move waits moves nothing", async () => {
    const { quest, member } = await sharedZoteroGrimoire({ items: TWO_BOOKS });
    const { owner, questId } = quest;
    const zotero = await zoteroPassageOf(owner, quest);
    const { id } = referenceBy(zotero, "Zola");
    const { id: before } = referenceBy(zotero, "Austen");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await holdPassage(tx, quest);
          await startWrites();
          await tx
            .delete(grimoireMembers)
            .where(
              and(
                eq(grimoireMembers.questId, questId),
                eq(grimoireMembers.userId, member.id),
              ),
            );
        },
        () => move(member, quest, id, before),
      ),
    ).resolves.toStrictEqual([saved("missing")]);
    expect(
      authorsOf((await zoteroPassageOf(owner, quest)).references),
    ).toStrictEqual(["Austen", "Zola"]);
  });

  test("a tag change that waits sees a mark made meanwhile", async () => {
    const quest = await zoteroGrimoire(await testUser(), {
      items: TWO_BOOKS,
      tag: READ,
    });
    const { owner, questId, listId } = quest;
    const { id } = referenceBy(await zoteroPassageOf(owner, quest), "Zola");

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, questId);
          await startWrites();
          await mark(owner, quest, id, true);
        },
        () =>
          saveZoteroPassageSettings(
            owner.id,
            { questId, listId },
            { name: "Reading", checkmarkTag: "done" },
          ),
      ),
    ).resolves.toStrictEqual([saved("pending")]);
    await expect(zoteroPassageOf(owner, quest)).resolves.toMatchObject({
      checkmarkTag: READ,
      pending: 1,
    });
  });

  test.each([
    [
      "keeps",
      (): Promise<void> => Promise.resolve(),
      [{ text: "Mining", waiting: true }],
    ],
    [
      "drops, with its item,",
      ({ account, itemKeys }: ZoteroGrimoire): Promise<void> =>
        deleteZoteroItem(
          fakeZoteroOrigin(),
          account.zoteroUserId,
          itemKeys[1] ?? "",
        ),
      [],
    ],
  ])(
    "a sync %s a note added while it waits to save",
    async (_what, changeInZotero, notes) => {
      const quest = await zoteroGrimoire(await testUser(), {
        items: TWO_BOOKS,
      });
      const { owner, questId, listId } = quest;
      const { zoteroUserId } = quest.account;
      const zola = referenceBy(await zoteroPassageOf(owner, quest), "Zola");
      const [, zolaKey = ""] = quest.itemKeys;
      await changeInZotero(quest);
      await holdZoteroItems(fakeZoteroOrigin(), zoteroUserId);
      const running = sync(quest);
      await zoteroItemsHeld(fakeZoteroOrigin(), zoteroUserId);

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await holdReference(tx, zola.id);
            await startWrites();
            // What saveZoteroNote writes once it holds the reference.
            await tx.insert(zoteroNotes).values({
              questId,
              listId,
              itemKey: zolaKey,
              position: 0,
              text: "",
              plain: true,
              pending: "Mining",
              revision: 1,
              writtenBy: owner.id,
            });
          },
          async () => {
            await releaseZoteroItems(fakeZoteroOrigin(), zoteroUserId);
            return await running;
          },
        ),
      ).resolves.toStrictEqual([saved("synced")]);

      const after = await zoteroPassageOf(owner, quest);

      expect(after.lastSync).toMatchObject({ waiting: notes.length });
      expect(after.references.flatMap((each) => each.notes)).toMatchObject(
        notes,
      );
      await expect(
        getDb().$count(zoteroNotes, eq(zoteroNotes.listId, listId)),
      ).resolves.toBe(notes.length);
    },
  );
});
