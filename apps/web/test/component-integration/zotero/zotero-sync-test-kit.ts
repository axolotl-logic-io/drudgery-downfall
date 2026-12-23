// What the server tests of Zotero List passages share: a quest with members
// and outsiders, finding a reference in a list, changing it as someone in the
// quest would, syncing, and holding a sync at the fake Zotero
// (test/support/zotero/fake-zotero.ts).
import type { User } from "@/domain/features/accounts/user.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
} from "@/domain/features/zotero/zotero-passage.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { moveZoteroReference } from "@/server/features/zotero/zotero-reference-moves.ts";
import { editZoteroReference } from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { citationMarker } from "@/util/features/essays/citation-marker.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { readParagraphEditor } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { steerZotero } from "../../support/zotero/fake-zotero-kit.ts";
import {
  bookBib,
  type ZoteroGrimoire,
  zoteroGrimoire,
  zoteroPassageOf,
} from "../../support/zotero/zotero-test-kit.ts";

const TWO_BOOKS = [
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Zola, Émile", "Germinal") },
];

const THREE_BOOKS = [
  { bib: bookBib("Zola, Émile", "Germinal") },
  { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
  { bib: bookBib("Morrison, Toni", "Beloved") },
];

// A Zotero quest with a member, and people it isn't open to: someone invited,
// someone removed and a stranger.
async function sharedZoteroGrimoire(
  options: Parameters<typeof zoteroGrimoire>[1],
): Promise<{
  readonly quest: ZoteroGrimoire;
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
  const quest = await zoteroGrimoire(owner, options);
  await addMember(owner, quest.questId, member);
  await addInvitee(owner, quest.questId, invitee);
  await addRemovedMember(owner, quest.questId, removed);
  return { quest, member, outsiders: [invitee, removed, stranger] };
}

// The fields as the form that a Zotero action takes.
function formOf(fields: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, value);
  }
  return form;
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

// The reference in the list whose entry starts with author, as the owner
// sees it.
async function referenceBy(
  quest: ZoteroGrimoire,
  author: string,
): Promise<ZoteroReference> {
  const { references } = await zoteroPassageOf(quest.owner, quest);
  const reference = references.find(({ entry }) =>
    plainText(entry).startsWith(author),
  );
  requireTestCondition(reference !== undefined, `No reference by ${author}`);
  return reference;
}

// Moves the reference before another, or to the end of its list.
function move(
  user: User,
  { questId, listId }: ZoteroGrimoire,
  { id: referenceId }: ZoteroReference,
  before?: ZoteroReference,
): ReturnType<typeof moveZoteroReference> {
  return moveZoteroReference(
    user.id,
    { questId, listId, referenceId },
    before?.id,
  );
}

function mark(
  user: User,
  { questId, listId }: ZoteroGrimoire,
  { id: referenceId }: ZoteroReference,
  isChecked: boolean,
): ReturnType<typeof editZoteroReference> {
  return editZoteroReference(
    user.id,
    { questId, listId, referenceId },
    { checked: isChecked },
  );
}

function sync(
  { owner, questId, listId }: ZoteroGrimoire,
  now?: () => Date,
): ReturnType<typeof syncZoteroPassage> {
  return syncZoteroPassage(owner.id, questId, listId, now);
}

// A sync that waits for the items of its collection until release, when
// Zotero answers with what the collection holds by then.
async function heldSync(quest: ZoteroGrimoire): Promise<{
  readonly running: ReturnType<typeof sync>;
  readonly release: () => Promise<unknown>;
}> {
  await steerZotero(quest.username, { kind: "hold" });
  const running = sync(quest);
  await steerZotero(quest.username, { kind: "held" });
  return {
    running,
    release: () => steerZotero(quest.username, { kind: "release" }),
  };
}

// How a write that answered value ended (writeWhileHeld).
function saved(value: unknown): PromiseSettledResult<unknown> {
  return { status: "fulfilled", value };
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
  formOf,
  heldSync,
  mark,
  move,
  referenceBy,
  saved,
  sharedZoteroGrimoire,
  sync,
  THREE_BOOKS,
  TWO_BOOKS,
};
