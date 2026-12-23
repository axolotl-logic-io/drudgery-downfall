// Paragraph saves that wait while a citation, or who may write, changes.
// Neither the save nor its answer may use what it read before the wait.
import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import {
  lockGrimoire,
  writeOnceRemoved,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { essayWithReferences } from "./citation-test-kit.ts";
import { lockEssay, sharedEssay, writeInTurn } from "./essay-test-kit.ts";

// A paragraph with one citation, and the citation's id.
async function citedEssay(): Promise<
  Awaited<ReturnType<typeof sharedEssay>> & { readonly citation: string }
> {
  const essay = await sharedEssay("Roads flooded.");
  const citation = crypto.randomUUID();
  await getDb()
    .insert(essayCitations)
    .values({
      id: citation,
      nodeId: essay.first.id,
      worksCited: [{ text: "Floods", italic: true }],
      defaultText: "Lee",
      workKey: "library:lee",
    });
  return { ...essay, citation };
}

describe("a citation that changes while a save waits", () => {
  test("is copied, and shown in a conflict, as the earlier save left it", async () => {
    const { owner, member, address, first, citation } = await citedEssay();
    await getDb()
      .update(users)
      .set({ name: "River Writer" })
      .where(eq(users.id, owner.id));
    const { id, version } = first;
    const text = `Roads flooded again. ${citationMarker(citation)}`;

    const [saved, copied, stale] = await writeInTurn(
      address,
      () =>
        saveParagraph(owner.id, address, {
          id,
          version,
          text,
          citations: [{ id: citation, ownText: "Lee 12" }],
        }),
      () => saveParagraph(member.id, address, { text }),
      () => saveParagraph(member.id, address, { id, version, text: "Stale." }),
    );

    expect(copied).toMatchObject({
      kind: "saved",
      current: { citations: [{ text: "Lee 12" }] },
    });
    expect(saved).toMatchObject({ kind: "saved" });
    expect(stale).toStrictEqual({
      kind: "conflict",
      latest: {
        id,
        section: null,
        text,
        version: version + 1,
        citations: [
          {
            id: citation,
            text: "Lee 12",
            ownText: "Lee 12",
            defaultText: "Lee",
            referenceId: null,
            href: null,
            entry: [{ text: "Floods", italic: true }],
          },
        ],
      },
      version: version + 1,
      savedBy: "River Writer",
      savedAt: expect.any(Date),
    });
  });

  test("is copied as a sync left it", async () => {
    const { owner, address, citation } = await citedEssay();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          // A sync holds the grimoire while it changes the citations.
          await lockGrimoire(tx, address.grimoireId);
          await startWrites();
          await tx
            .update(essayCitations)
            .set({ defaultText: "Lee and Park" })
            .where(eq(essayCitations.id, citation));
        },
        () =>
          saveParagraph(owner.id, address, {
            text: `Roads flooded again. ${citationMarker(citation)}`,
          }),
      ),
    ).resolves.toMatchObject([
      { value: { current: { citations: [{ text: "Lee and Park" }] } } },
    ]);
  });
});

describe("a picked reference that changes while a save waits", () => {
  test("is cited as a sync left it", async () => {
    const { owner, address, austen } = await essayWithReferences();
    const id = crypto.randomUUID();

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockGrimoire(tx, address.grimoireId);
          await startWrites();
          await tx
            .update(zoteroReferences)
            .set({ defaultCitationText: "Austen and Lee" })
            .where(eq(zoteroReferences.id, austen.id));
        },
        () =>
          saveParagraph(owner.id, address, {
            text: `Water rose. ${citationMarker(id)}`,
            citations: [{ id, referenceId: austen.id, ownText: null }],
          }),
      ),
    ).resolves.toMatchObject([
      { value: { current: { citations: [{ text: "Austen and Lee" }] } } },
    ]);
  });

  test("doesn't block a move that holds its passage", async () => {
    const { owner, address, austen, morrison } = await essayWithReferences();
    const picked = [austen, morrison].map(({ id: referenceId }) => ({
      id: crypto.randomUUID(),
      referenceId,
      ownText: null,
    }));

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          // A move locks the passage, and then changes many of its references.
          await tx
            .select()
            .from(zoteroPassages)
            .where(eq(zoteroPassages.grimoireId, address.grimoireId))
            .for("no key update");
          await startWrites();
          await tx
            .update(zoteroReferences)
            .set({ position: sql`${zoteroReferences.position} + 1` })
            .where(eq(zoteroReferences.grimoireId, address.grimoireId));
        },
        () =>
          saveParagraph(owner.id, address, {
            text: picked.map(({ id }) => citationMarker(id)).join(" "),
            citations: picked,
          }),
      ),
    ).resolves.toMatchObject([
      {
        value: {
          current: { citations: [{ text: "Austen" }, { text: "Morrison" }] },
        },
      },
    ]);
  });
});

describe("a stale save by a member who leaves while it waits", () => {
  test("doesn't show them the latest text", async () => {
    const { owner, member, address, first } = await sharedEssay("It rained.");
    const { id, version } = first;
    await saveParagraph(owner.id, address, { id, version, text: "Private." });

    await expect(
      writeOnceRemoved(member.id, address.grimoireId, () =>
        saveParagraph(member.id, address, { id, version, text: "Stale." }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "unavailable" } },
    ]);
  });

  test("doesn't hold up their removal while it waits for the essay", async () => {
    const { owner, member, address, first } = await sharedEssay("It rained.");
    const { id, version } = first;

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockEssay(tx, address);
          await startWrites();
          await expect(
            removeFromGrimoire(owner.id, {
              grimoireId: address.grimoireId,
              person: member.id,
            }),
          ).resolves.toBe("removed");
        },
        () =>
          saveParagraph(member.id, address, { id, version, text: "Too late." }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "unavailable" } },
    ]);
  });
});
