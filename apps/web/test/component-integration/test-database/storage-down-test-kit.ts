// For server tests of use_case_storage_unavailable: the test database's
// address, pointed at a port where nothing can answer, so every query fails
// at once the way it does when Neon can't be reached. getDb() keeps the
// client it makes first, so a test file calls stubStorageDown before any
// query runs, and reads the working database afterwards through a fresh
// module graph (restoreStorage).

import { vi } from "vitest";
import { authSecret } from "@/server/auth/better-auth.ts";
import { SESSION_COOKIE_NAME } from "@/server/auth/session-cookie.ts";
import { readDatabaseUrl } from "@/server/infrastructure/env.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { userIdFixture } from "../../support/id-fixtures.ts";

// An unavailable local database port, shared by the storage outage tests.
const DEAD_DATABASE_PORT = 1;

// Points DATABASE_URL at the dead port, for every database client made
// from now on in this test file.
function stubStorageDown(): void {
  const url = new URL(readDatabaseUrl());
  url.port = String(DEAD_DATABASE_PORT);
  vi.stubEnv("DATABASE_URL", url.href);
}

// Points DATABASE_URL back at the test database and forgets every module,
// so a module imported after this makes a new client that reaches it.
function restoreStorage(): void {
  vi.unstubAllEnvs();
  vi.resetModules();
}

// A user who was never stored, since nothing can be stored while the
// storage is down.
function unstoredUser(): User {
  return {
    id: userIdFixture(),
    email: `storage-down-${crypto.randomUUID()}@example.test`,
    role: "user",
    name: undefined,
    accountState: "signed_up",
    timeZone: "UTC",
  };
}

const HMAC = { name: "HMAC", hash: "SHA-256" } as const;

// The value of a session cookie that the browser got before the storage
// went down: the session's token, signed the way Better Auth signs it, so
// reading the session gets as far as the database.
async function heldSessionCookie(): Promise<{ name: string; value: string }> {
  const token = crypto.randomUUID();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(await authSecret()),
    HMAC,
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(HMAC.name, key, encoder.encode(token)),
  );
  const signed = `${token}.${btoa(String.fromCharCode(...signature))}`;
  return { name: SESSION_COOKIE_NAME, value: encodeURIComponent(signed) };
}

export { heldSessionCookie, restoreStorage, stubStorageDown, unstoredUser };
