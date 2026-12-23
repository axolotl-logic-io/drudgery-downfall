// What the server tests of Zotero List passages share: finding a reference
// in a list, changing it as someone in the quest would, syncing, and
// stepping in between the site and the fake Zotero
// (test/support/zotero/fake-zotero.ts).
import { eq } from "drizzle-orm";
import { vi } from "vitest";
import type { User } from "@/domain/features/accounts/user.ts";
import type {
  ZoteroNoteId,
  ZoteroReferenceId,
} from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
} from "@/domain/features/zotero/zotero-passage.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { saveZoteroNote } from "@/server/features/zotero/zotero-note-writes.ts";
import { moveZoteroReference } from "@/server/features/zotero/zotero-reference-moves.ts";
import { markZoteroReference } from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readParagraphEditor } from "../../support/test-database/page-reads-test-kit.ts";
import {
  zoteroItemNow,
  zoteroNoteWrites,
} from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  fakeZoteroOrigin,
  type ZoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";

// The checkmark tag of a checkable list.
const READ = "read";

const TWO_BOOKS = [
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Zola, Émile", "Germinal") },
];

const THREE_BOOKS = [
  { bib: bookBib("Zola, Émile", "Germinal") },
  { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
  { bib: bookBib("Morrison, Toni", "Beloved") },
];

function entriesOf(zotero: ZoteroPassage): string[] {
  return zotero.references.map(({ entry }) => plainText(entry));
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

// The reference whose entry starts with author.
function referenceBy(zotero: ZoteroPassage, author: string): ZoteroReference {
  const reference = zotero.references.find(({ entry }) =>
    plainText(entry).startsWith(author),
  );
  if (reference === undefined) {
    throw new Error(`No reference by ${author}`);
  }
  return reference;
}

// The user's own name, which their notes show.
async function named(user: User, name: string): Promise<void> {
  await getDb().update(users).set({ name }).where(eq(users.id, user.id));
}

// Moves the reference before another, or to the end of its list.
function move(
  user: User,
  quest: ZoteroGrimoire,
  referenceId: ZoteroReferenceId,
  before: ZoteroReferenceId | undefined,
): ReturnType<typeof moveZoteroReference> {
  return moveZoteroReference(
    user.id,
    { questId: quest.questId, listId: quest.listId, referenceId },
    before,
  );
}

function mark(
  user: User,
  quest: ZoteroGrimoire,
  referenceId: ZoteroReferenceId,
  isChecked: boolean,
): ReturnType<typeof markZoteroReference> {
  return markZoteroReference(
    user.id,
    { questId: quest.questId, listId: quest.listId, referenceId },
    isChecked,
  );
}

// Saves user's note on the reference by author: a new one, or the note
// noteId when given.
async function writeNote(
  user: User,
  quest: ZoteroGrimoire,
  {
    author,
    noteId,
  }: { readonly author: string; readonly noteId?: ZoteroNoteId | undefined },
  text: string,
): ReturnType<typeof saveZoteroNote> {
  const { id: referenceId } = referenceBy(
    await zoteroPassageOf(quest.owner, quest),
    author,
  );
  return saveZoteroNote(
    user.id,
    { questId: quest.questId, listId: quest.listId, referenceId, noteId },
    text,
  );
}

function sync(
  quest: ZoteroGrimoire,
  now?: () => Date,
): ReturnType<typeof syncZoteroPassage> {
  return syncZoteroPassage(quest.owner.id, quest.questId, quest.listId, now);
}

// The notes on the reference by author, as the owner sees them.
async function notesOn(
  quest: ZoteroGrimoire,
  author: string,
): Promise<ZoteroReference["notes"]> {
  return referenceBy(await zoteroPassageOf(quest.owner, quest), author).notes;
}

function noteWrites(
  quest: ZoteroGrimoire,
): ReturnType<typeof zoteroNoteWrites> {
  return zoteroNoteWrites(fakeZoteroOrigin(), quest.account.zoteroUserId);
}

// The tags of the item as the fake Zotero holds it.
async function tagsOf(
  quest: ZoteroGrimoire,
  itemKey: string,
): Promise<string[]> {
  const item = await zoteroItemNow(
    fakeZoteroOrigin(),
    quest.account.zoteroUserId,
    itemKey,
  );
  return (item?.tags ?? []).map(({ tag }) => tag);
}

// Steps in once, at the first request the site makes while during runs
// whose method and address match: meet decides what comes of it, and send
// passes it on.
async function meetZoteroRequest<T>(
  [method, address]: readonly [method: string, address: RegExp],
  meet: (send: () => Promise<Response>) => Promise<Response>,
  during: () => Promise<T>,
): Promise<T> {
  const request = globalThis.fetch;
  let hasMet = false;
  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation((input, init) => {
      if (
        hasMet ||
        (init?.method ?? "GET") !== method ||
        !address.test(String(input))
      ) {
        return request(input, init);
      }
      hasMet = true;
      return meet(() => request(input, init));
    });
  try {
    return await during();
  } finally {
    spy.mockRestore();
  }
}

// An essay in the quest whose one paragraph cites the references: reads
// the paragraph again with its citations.
async function citedParagraph(
  { owner, questId }: ZoteroGrimoire,
  references: readonly {
    readonly id: ZoteroReferenceId;
    readonly ownText: string | null;
  }[],
): Promise<() => ReturnType<typeof readParagraphEditor>> {
  const essay = await savePassage(owner.id, questId, {
    type: "essay",
    name: "Floods and memory",
  });
  requireTestCondition(
    typeof essay === "object" && "id" in essay,
    "Essay was not created",
  );
  const address = { questId, essayId: essay.id };
  const citations = references.map(({ id, ownText }) => ({
    id: crypto.randomUUID(),
    referenceId: id,
    ownText,
  }));
  const result = await saveParagraph(owner.id, address, {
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
  authorsOf,
  citedParagraph,
  entriesOf,
  mark,
  meetZoteroRequest,
  move,
  named,
  notesOn,
  noteWrites,
  READ,
  referenceBy,
  sync,
  THREE_BOOKS,
  TWO_BOOKS,
  tagsOf,
  writeNote,
};
