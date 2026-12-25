// What the server tests of Zotero List passages share: a grimoire with members
// and outsiders, finding a reference in a passage, changing it as someone in
// the grimoire would, syncing, and holding a sync at the fake Zotero
// (tests/shared/zotero/fake-zotero.ts).
import { vi } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
} from "#tests/shared/stored-members-test-kit.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readParagraphEditor } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
} from "@/domain/features/zotero/zotero-passage.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import {
  editZoteroReference,
  moveZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

const TWO_BOOKS = [
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Zola, Émile", "Germinal") },
];

const THREE_BOOKS = [
  { bib: bookBib("Zola, Émile", "Germinal") },
  { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
  { bib: bookBib("Morrison, Toni", "Beloved") },
];

// A Zotero grimoire with a member, and people it isn't open to: someone
// invited, someone removed and a stranger.
async function sharedZoteroGrimoire(
  options: Parameters<typeof zoteroGrimoire>[1],
): Promise<{
  readonly grimoire: ZoteroGrimoire;
  readonly member: User;
  readonly outsiders: readonly User[];
}> {
  const [owner, member, invitee, removed, stranger] = await Promise.all([
    testUser(),
    testUser(),
    testUser(),
    testUser(),
    testUser(),
  ]);
  const grimoire = await zoteroGrimoire(owner, options);
  await addMember(owner, grimoire.grimoireId, member);
  await addInvitee(owner, grimoire.grimoireId, invitee);
  await addRemovedMember(owner, grimoire.grimoireId, removed);
  return { grimoire, member, outsiders: [invitee, removed, stranger] };
}

function entriesOf({
  references,
}: Pick<ZoteroPassage, "references">): string[] {
  return references.map(({ entry }) => plainText(entry));
}

// Each reference's author, in the order given.
function authorsOf(
  references: readonly Pick<ZoteroReference, "entry">[],
): string[] {
  return references.map(({ entry }) => {
    const text = plainText(entry);
    return text.slice(0, text.indexOf(","));
  });
}

// The authors in the grimoire's passage, in its order, as the owner sees it.
async function authorsIn(grimoire: ZoteroGrimoire): Promise<string[]> {
  return authorsOf(
    (await zoteroPassageOf(grimoire.owner, grimoire)).references,
  );
}

// The reference in the passage whose entry starts with author, as the owner
// sees it.
async function referenceBy(
  grimoire: ZoteroGrimoire,
  author: string,
): Promise<ZoteroReference> {
  const { references } = await zoteroPassageOf(grimoire.owner, grimoire);
  const reference = references.find(({ entry }) =>
    plainText(entry).startsWith(author),
  );
  requireTestCondition(reference !== undefined, `No reference by ${author}`);
  return reference;
}

// Makes Zotero answer the next read of a collection with more items than the
// site reads.
function answerWithTooManyItems(): void {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({ key: "READING1", data: { name: "Reading" } }),
    )
    .mockResolvedValueOnce(
      Response.json([], {
        headers: [
          ["Last-Modified-Version", "2"],
          ["Total-Results", "10001"],
        ],
      }),
    );
}

// Moves the reference before another, or to the end of its passage.
function move(
  user: User,
  { grimoireId, passageId }: ZoteroGrimoire,
  { id: referenceId }: ZoteroReference,
  before?: ZoteroReference,
): ReturnType<typeof moveZoteroReference> {
  return moveZoteroReference(
    user.id,
    { grimoireId, passageId, referenceId },
    before?.id,
  );
}

function editReference(
  user: User,
  { grimoireId, passageId }: ZoteroGrimoire,
  { id: referenceId }: ZoteroReference,
  change: Parameters<typeof editZoteroReference>[2],
): ReturnType<typeof editZoteroReference> {
  return editZoteroReference(
    user.id,
    { grimoireId, passageId, referenceId },
    change,
  );
}

function sync(
  { owner, grimoireId, passageId }: ZoteroGrimoire,
  now?: () => Date,
): ReturnType<typeof syncZoteroPassage> {
  return syncZoteroPassage(owner.id, grimoireId, passageId, now);
}

// A sync that waits for the items of its collection until release, when
// Zotero answers with what the collection holds by then. It reads this many
// pages of them before the one that it waits for.
async function heldSync(
  grimoire: ZoteroGrimoire,
  pagesRead = 0,
): Promise<{
  readonly running: ReturnType<typeof sync>;
  readonly release: () => Promise<unknown>;
}> {
  await steerZotero(grimoire.username, {
    kind: "hold",
    passing: pagesRead,
  });
  const running = sync(grimoire);
  await steerZotero(grimoire.username, { kind: "held" });
  return {
    running,
    release: () => steerZotero(grimoire.username, { kind: "release" }),
  };
}

// How a write that answered value ended (writeWhileHeld).
function saved(value: unknown): PromiseSettledResult<unknown> {
  return { status: "fulfilled", value };
}

// An essay in the grimoire whose one paragraph cites the references: reads the
// paragraph again with its citations.
async function citedParagraph(
  { owner, grimoireId }: ZoteroGrimoire,
  references: readonly {
    readonly id: ZoteroReferenceId;
    readonly ownText: string | null;
  }[],
): Promise<() => ReturnType<typeof readParagraphEditor>> {
  const essay = await savedPassage(owner.id, grimoireId, {
    type: "essay",
    name: "Floods and memory",
  });
  const address = { grimoireId, essayId: essay.id };
  const citations = references.map(({ id, ownText }) => ({
    id: crypto.randomUUID(),
    referenceId: id,
    ownText,
  }));
  const result = await saveParagraph(owner.id, address, {
    place: { kind: "end" },
    text: `Water rose. ${citations.map(({ id }) => citationMarker(id)).join(" ")}`,
    citations,
  });
  requireTestCondition(
    result.kind === "saved" && result.current !== undefined,
    "Paragraph was not saved",
  );
  const { id: paragraphId } = result.current;
  return () => readParagraphEditor(owner.id, address, { id: paragraphId });
}

export {
  answerWithTooManyItems,
  authorsIn,
  authorsOf,
  citedParagraph,
  editReference,
  entriesOf,
  heldSync,
  move,
  referenceBy,
  saved,
  sharedZoteroGrimoire,
  sync,
  THREE_BOOKS,
  TWO_BOOKS,
};
