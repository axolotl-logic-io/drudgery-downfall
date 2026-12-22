// What the fake Zotero (fake-zotero.ts) holds, in memory. Tests set it up
// and steer it through the controls in fake-zotero-controls.ts.
import { randomBytes } from "node:crypto";

// The digits and letters Zotero makes object keys from: no 0, 1 or O.
const KEY_CHARACTERS = ["23456789", "ABCDEFGHIJKLMN", "PQRSTUVWXYZ"].join("");
const KEY_LENGTH = 8;
const TOKEN_BYTES = 12;
const FIRST_USER_ID = 100_000;
const SERVICE_UNAVAILABLE = 503;

interface FakeTag {
  tag: string;
  type?: number | undefined;
}

interface FakeItem {
  key: string;
  version: number;
  itemType: string;
  bib: string;
  citation: string;
  // A field a tag write must leave alone.
  title: string;
  tags: FakeTag[];
  collections: string[];
  // A child note's item and HTML; a bibliographic item has neither.
  parentItem: string | undefined;
  note: string;
  // In the library's trash: read by its key alone, no longer in a list.
  trashed: boolean;
}

interface FakeCollection {
  key: string;
  name: string;
  parent: string | undefined;
}

// What someone in Zotero changes about an item.
type FakeItemEdit = {
  [Field in
    | "bib"
    | "citation"
    | "tags"
    | "collections"
    | "note"
    | "parentItem"
    | "trashed"]?: FakeItem[Field] | undefined;
};

interface FakeUser {
  id: string;
  username: string;
  collections: Map<string, FakeCollection>;
  items: Map<string, FakeItem>;
  // The keys of the items deleted for good.
  deleted: Set<string>;
  // An edit someone makes in Zotero just before each of the item's next
  // times writes, so each meets a newer version.
  interference: Map<string, { edit: FakeItemEdit; times: number }>;
  // Once this many more writes succeed, every library request for the
  // user fails with failStatus.
  writesBeforeFailure: number | undefined;
  failStatus: number;
  // Requests for the user's collection items wait for a release.
  hold: boolean;
  // Every tag write the fake accepted.
  patches: { itemKey: string; tags: string[] }[];
  // Every note write the fake accepted: new notes and changed ones.
  noteWrites: { noteKey: string; parentItem: string; note: string }[];
}

interface FakeKey {
  userId: string;
  write: boolean;
  revoked: boolean;
}

interface RequestToken {
  secret: string;
  callback: string;
  write: boolean;
  approved: { userId: string; verifier: string } | undefined;
}

interface FakeState {
  users: Map<string, FakeUser>;
  keys: Map<string, FakeKey>;
  tokens: Map<string, RequestToken>;
  // What releases each held collection item request, by user.
  held: Map<string, (() => void)[]>;
  // Who waits for a request to be held, by user.
  holdWaiters: Map<string, (() => void)[]>;
}

function fakeState(): FakeState {
  return {
    users: new Map(),
    keys: new Map(),
    tokens: new Map(),
    held: new Map(),
    holdWaiters: new Map(),
  };
}

// An object key as Zotero makes them.
function newKey(): string {
  return Array.from(
    randomBytes(KEY_LENGTH),
    (byte) => KEY_CHARACTERS[byte % KEY_CHARACTERS.length],
  ).join("");
}

function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

// Adds an account with an empty library.
function addUser(state: FakeState, username: string): FakeUser {
  const user: FakeUser = {
    id: String(FIRST_USER_ID + state.users.size),
    username,
    collections: new Map(),
    items: new Map(),
    deleted: new Set(),
    interference: new Map(),
    writesBeforeFailure: undefined,
    failStatus: SERVICE_UNAVAILABLE,
    hold: false,
    patches: [],
    noteWrites: [],
  };
  state.users.set(user.id, user);
  return user;
}

// Adds an item to the user's library at its first version: a book, unless
// seed says otherwise.
function addItem(user: FakeUser, seed: Partial<FakeItem>): FakeItem {
  const item: FakeItem = {
    key: newKey(),
    version: 1,
    itemType: "book",
    bib: "",
    citation: "(Untitled)",
    title: "A work",
    tags: [],
    collections: [],
    parentItem: undefined,
    note: "",
    trashed: false,
    ...seed,
  };
  user.items.set(item.key, item);
  return item;
}

// Changes the item as someone in Zotero would, raising its version.
function editItem(item: FakeItem, edit: FakeItemEdit): void {
  item.bib = edit.bib ?? item.bib;
  item.citation = edit.citation ?? item.citation;
  item.tags = edit.tags ?? item.tags;
  item.collections = edit.collections ?? item.collections;
  item.note = edit.note ?? item.note;
  item.parentItem = edit.parentItem ?? item.parentItem;
  item.trashed = edit.trashed ?? item.trashed;
  item.version += 1;
}

function userOf(state: FakeState, userId: string): FakeUser {
  const user = state.users.get(userId);
  if (user === undefined) {
    throw new Error(`No fake Zotero user ${userId}`);
  }
  return user;
}

function wake(waiters: Map<string, (() => void)[]>, userId: string): void {
  const waiting = waiters.get(userId) ?? [];
  for (const resolve of waiting) {
    resolve();
  }
  waiters.delete(userId);
}

export type { FakeCollection, FakeItem, FakeKey, FakeState, FakeUser };
export {
  addItem,
  addUser,
  editItem,
  fakeState,
  newKey,
  newToken,
  SERVICE_UNAVAILABLE,
  userOf,
  wake,
};
