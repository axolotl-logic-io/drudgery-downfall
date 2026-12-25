// Zotero List passages for a server or Playwright test: a Zotero
// account of the test's own in the run's fake Zotero (fake-zotero.ts),
// connected through the OAuth flow the site uses, and a grimoire with a passage
// imported from one of its collections, made through the site's writes.

import { createGrimoire } from "#tests/shared/create-grimoire-test-kit.ts";
import { readZoteroPassage } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import { GRIMOIRE_ID, type GrimoireId } from "@/domain/shared/ids.ts";
import {
  beginZoteroConnection,
  finishZoteroConnection,
} from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { importZoteroCollection } from "@/server/features/zotero/zotero-sync.ts";
import type { FakeItemSeed } from "./fake-zotero-controls.ts";
import {
  answerZoteroAuthorization,
  steerZotero,
} from "./fake-zotero-test-kit.ts";

const SITE = "http://localhost:3494";

// The username of a Zotero account of the test's own.
function zoteroUsername(): string {
  return `reader-${crypto.randomUUID()}`;
}

// Goes through OAuth for the user with the Zotero account with username, as
// Connect Zotero and accepting on Zotero's page do. The address of the site
// that they come back to.
async function returnFromZotero(user: User, username: string): Promise<string> {
  const started = await beginZoteroConnection(user.id, {
    origin: SITE,
    grimoireId: GRIMOIRE_ID.parse(crypto.randomUUID()),
    section: "zotero",
  });
  if (started.kind !== "authorize") {
    throw new Error(`Connecting Zotero answered ${started.kind}`);
  }
  const back = await answerZoteroAuthorization(started.url, username, "accept");
  return await finishZoteroConnection(user.id, {
    token: back.searchParams.get("oauth_token") ?? "",
    verifier: back.searchParams.get("oauth_verifier") ?? "",
  });
}

// Connects the user's Drudgery's Downfall account to the Zotero account with
// username. The API key the site saved.
async function connectZotero(user: User, username: string): Promise<string> {
  const returned = await returnFromZotero(user, username);
  if (!returned.includes("zotero=connected")) {
    throw new Error(`Connecting Zotero returned to ${returned}`);
  }
  const key = await readZoteroKey(user.id);
  if (key === undefined) {
    throw new Error("The Zotero connection was not saved");
  }
  return key.apiKey;
}

// The bib HTML of a book's MLA entry, with its title in italics.
function bookBib(author: string, title: string): string {
  return `${author}. <i>${title}</i>. Example Press, 2020.`;
}

// Imports the collection, which must add a passage.
async function importPassage(
  ...source: Parameters<typeof importZoteroCollection>
): Promise<PassageId> {
  const imported = await importZoteroCollection(...source);
  if (imported.kind !== "added") {
    throw new Error(
      `Importing the collection answered ${JSON.stringify(imported)}`,
    );
  }
  return imported.id;
}

// A connected owner's grimoire with a passage imported from a new collection of
// these items.
interface ZoteroGrimoire {
  readonly owner: User;
  // The owner's username at Zotero.
  readonly username: string;
  readonly grimoireId: GrimoireId;
  readonly collectionKey: string;
  readonly passageId: PassageId;
  readonly itemKeys: readonly string[];
}

async function zoteroGrimoire(
  owner: User,
  {
    items,
    checkable = false,
    collection = "Reading",
    now,
  }: {
    readonly items: readonly Omit<FakeItemSeed, "collections">[];
    readonly checkable?: boolean;
    readonly collection?: string;
    readonly now?: () => Date;
  },
): Promise<ZoteroGrimoire> {
  const username = zoteroUsername();
  await connectZotero(owner, username);
  const { id: grimoireId } = await createGrimoire(
    owner.id,
    GRIMOIRE_NAME.parse("Thesis"),
  );
  const collectionKey = await steerZotero(username, {
    kind: "add-collection",
    name: collection,
  });
  const itemKeys = await Promise.all(
    items.map((item) =>
      steerZotero(username, {
        kind: "add-item",
        item: { ...item, collections: [collectionKey] },
      }),
    ),
  );
  const passageId = await importPassage(
    owner.id,
    grimoireId,
    { collectionKey, checkable },
    now,
  );
  return { owner, username, grimoireId, collectionKey, passageId, itemKeys };
}

// The passage as the user sees it, which must exist.
async function zoteroPassageOf(
  user: User,
  {
    grimoireId,
    passageId,
  }: { readonly grimoireId: GrimoireId; readonly passageId: PassageId },
): Promise<ZoteroPassage> {
  const zotero = await readZoteroPassage(user.id, grimoireId, passageId);
  if (zotero === undefined) {
    throw new Error("The Zotero List passage is not open to the user");
  }
  return zotero;
}

export type { ZoteroGrimoire };
export {
  bookBib,
  connectZotero,
  importPassage,
  returnFromZotero,
  zoteroGrimoire,
  zoteroPassageOf,
  zoteroUsername,
};
