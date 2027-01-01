import { vi } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { addInvitee, addMember, addRemovedMember } from "#tests/shared/stored-members-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readParagraphEditor } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  bookBib,
  type ZoteroGoal,
  zoteroGoal,
  zoteroPassageOf,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage, ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import {
  editZoteroReference,
  moveZoteroReference,
} from "@/server/features/zotero/zotero-reference-writes.ts";
import { syncZoteroPassage } from "@/server/features/zotero/zotero-sync.ts";
import { citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { plainText } from "@/shared/features/zotero/entry-text.ts";

const TWO_BOOKS = [
  { bib: bookBib("Austen, Jane", "Emma") },
  { bib: bookBib("Zola, Émile", "Germinal") },
];

const THREE_BOOKS = [
  { bib: bookBib("Zola, Émile", "Germinal") },
  { bib: bookBib("Austen, Jane", "Emma"), citation: "(Austen)" },
  { bib: bookBib("Morrison, Toni", "Beloved") },
];

async function sharedZoteroGoal(options: Parameters<typeof zoteroGoal>[1]): Promise<{
  readonly goal: ZoteroGoal;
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
  const goal = await zoteroGoal(owner, options);
  await addMember(owner, goal.goalId, member);
  await addInvitee(owner, goal.goalId, invitee);
  await addRemovedMember(owner, goal.goalId, removed);
  return { goal, member, outsiders: [invitee, removed, stranger] };
}

function entriesOf({ references }: Pick<ZoteroPassage, "references">): string[] {
  return references.map(({ entry }) => plainText(entry));
}

function authorsOf(references: readonly Pick<ZoteroReference, "entry">[]): string[] {
  return references.map(({ entry }) => {
    const text = plainText(entry);
    return text.slice(0, text.indexOf(","));
  });
}

async function authorsIn(goal: ZoteroGoal): Promise<string[]> {
  return authorsOf((await zoteroPassageOf(goal.owner, goal)).references);
}

async function referenceBy(goal: ZoteroGoal, author: string): Promise<ZoteroReference> {
  const { references } = await zoteroPassageOf(goal.owner, goal);
  const reference = references.find(({ entry }) => plainText(entry).startsWith(author));
  requireTestCondition(reference !== undefined, `No reference by ${author}`);
  return reference;
}

function answerWithTooManyItems(): void {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ key: "READING1", data: { name: "Reading" } }))
    .mockResolvedValueOnce(
      Response.json([], {
        headers: [
          ["Last-Modified-Version", "2"],
          ["Total-Results", "10001"],
        ],
      }),
    );
}

function move(
  user: User,
  { goalId, passageId }: ZoteroGoal,
  { id: referenceId }: ZoteroReference,
  before?: ZoteroReference,
): ReturnType<typeof moveZoteroReference> {
  return moveZoteroReference(user.id, { goalId, passageId, referenceId }, before?.id);
}

function editReference(
  user: User,
  { goalId, passageId }: ZoteroGoal,
  { id: referenceId }: ZoteroReference,
  change: Parameters<typeof editZoteroReference>[2],
): ReturnType<typeof editZoteroReference> {
  return editZoteroReference(user.id, { goalId, passageId, referenceId }, change);
}

function sync(
  { owner, goalId, passageId }: ZoteroGoal,
  now?: () => Date,
): ReturnType<typeof syncZoteroPassage> {
  return syncZoteroPassage(owner.id, goalId, passageId, now);
}

async function heldSync(
  goal: ZoteroGoal,
  pagesRead = 0,
): Promise<{
  readonly running: ReturnType<typeof sync>;
  readonly release: () => Promise<unknown>;
}> {
  await steerZotero(goal.username, {
    kind: "hold",
    passing: pagesRead,
  });
  const running = sync(goal);
  await steerZotero(goal.username, { kind: "held" });
  return {
    running,
    release: () => steerZotero(goal.username, { kind: "release" }),
  };
}

function saved(value: unknown): PromiseSettledResult<unknown> {
  return { status: "fulfilled", value };
}

async function citedParagraph(
  { owner, goalId }: ZoteroGoal,
  references: readonly {
    readonly id: ZoteroReferenceId;
    readonly ownText: string | null;
  }[],
): Promise<() => ReturnType<typeof readParagraphEditor>> {
  const address = await testEssay(owner.id, goalId, "Floods and memory");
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
  sharedZoteroGoal,
  sync,
  THREE_BOOKS,
  TWO_BOOKS,
};
