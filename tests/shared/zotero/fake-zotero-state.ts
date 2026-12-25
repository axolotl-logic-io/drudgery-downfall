import { randomBytes } from "node:crypto";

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

interface Gate {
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
  version: number;
  isFailing: boolean;
  isKeepingKeys: boolean;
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
  readonly keys: Map<string, FakeUser>;
  readonly tokens: Map<string, RequestToken>;
}

function fakeState(): FakeState {
  return { users: new Map(), keys: new Map(), tokens: new Map() };
}

function newKey(): string {
  return Array.from(
    randomBytes(KEY_LENGTH),
    (byte) => KEY_CHARACTERS[byte % KEY_CHARACTERS.length],
  ).join("");
}

function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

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
