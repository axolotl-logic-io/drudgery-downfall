// getDb() keeps its first client, so call stubStorageDown before any query.

import { vi } from "vitest";
import { authSecret } from "@/server/features/accounts/better-auth.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { readDatabaseUrl } from "@/server/shared/env.ts";

const DEAD_DATABASE_PORT = 1;

function stubStorageDown(): void {
  const url = new URL(readDatabaseUrl());
  url.port = String(DEAD_DATABASE_PORT);
  vi.stubEnv("DATABASE_URL", url.href);
}

function restoreStorage(): void {
  vi.unstubAllEnvs();
  vi.resetModules();
}

const HMAC = { name: "HMAC", hash: "SHA-256" } as const;

async function heldSessionCookie(): Promise<{ name: string; value: string }> {
  const token = crypto.randomUUID();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(authSecret()),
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

export { heldSessionCookie, restoreStorage, stubStorageDown };
