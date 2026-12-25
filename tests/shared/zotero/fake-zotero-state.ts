// What the fake Zotero (fake-zotero.ts) holds, in memory. Tests set it up
// and steer it through the controls in fake-zotero-controls.ts.
import { randomBytes } from "node:crypto";

// The digits and letters Zotero makes object keys from: no 0, 1 or O.
const KEY_CHARACTERS = ["23456789", "ABCDEFGHIJKLMN", "PQRSTUVWXYZ"].join("");
const KEY_LENGTH = 8;
const TOKEN_BYTES = 12;
const FIRST_USER_ID = 100_000;

interface FakeItem {
  itemType: string;
  bib: string;
  citation: string;
  tags: string[];
  collections: string[];
}

interface FakeCollection {
  name: string;
  readonly parent: string | undefined;
}

// Where a request for a user's collection items waits.
interface Gate {
  // How many requests still go on before the one that waits.
  passing: number;
  readonly reached: PromiseWithResolvers<void>;
  readonly opened: PromiseWithResolvers<void>;
  isTaken: boolean;
}

interface FakeUser {
  readonly id: string;
  readonly username: string;
  readonly collections: Map<string, FakeCollection>;
  readonly items: Map<string, FakeItem>;
  // Every change to the library raises it.
  version: number;
  // Whether every library request for the user fails.
  isFailing: boolean;
  // Whether deleting one of the user's keys fails and leaves it working.
  isKeepingKeys: boolean;
  // What Zotero says that the user's keys may do.
  access: unknown;
  gate: Gate | undefined;
}

interface RequestToken {
  readonly secret: string;
  readonly callback: string;
  approved: { readonly user: FakeUser; readonly verifier: string } | undefined;
}

interface FakeState {
  readonly users: Map<string, FakeUser>;
  // Whose library each API key reads.
  readonly keys: Map<string, FakeUser>;
  readonly tokens: Map<string, RequestToken>;
}

function fakeState(): FakeState {
  return { users: new Map(), keys: new Map(), tokens: new Map() };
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

// The user with the username, who starts with an empty library.
function userNamed({ users }: FakeState, username: string): FakeUser {
  const user = users.get(username) ?? {
    id: String(FIRST_USER_ID + users.size),
    username,
    collections: new Map(),
    items: new Map(),
    version: 1,
    isFailing: false,
    isKeepingKeys: false,
    access: { user: { library: true, notes: false, write: false } },
    gate: undefined,
  };
  users.set(username, user);
  return user;
}

export type { FakeCollection, FakeItem, FakeState, FakeUser };
export { fakeState, newKey, newToken, userNamed };
