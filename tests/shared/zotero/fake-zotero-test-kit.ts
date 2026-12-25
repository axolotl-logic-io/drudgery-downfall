// Sets up and steers the run's fake Zotero (fake-zotero.ts) from a test, and
// answers its OAuth page as a user would.

import { z } from "zod";
import { readZoteroOrigins } from "@/server/shared/env.ts";
import type { ZoteroControl } from "./fake-zotero-controls.ts";

// Where the fake Zotero listens (fake-zotero.ts).
const FAKE_ZOTERO_HOST = "http://127.0.0.1:";

// The run's fake Zotero, as ZOTERO_API_ORIGIN names it: the server tests'
// setup (vitest.server-setup.ts) sets it, and Playwright copies it from the
// fake's web server (playwright.config.ts). Seeding goes to the fake alone,
// never to zotero.org.
function fakeZoteroOrigin(): string {
  const { api } = readZoteroOrigins();
  if (!api.startsWith(FAKE_ZOTERO_HOST)) {
    throw new Error(`The fake Zotero didn't start; Zotero is at ${api}`);
  }
  return api;
}

// Sends the control request (fake-zotero-controls.ts) for the Zotero user's
// library, which starts empty. The key of the collection or item it added, the
// count it asked for, or "".
async function steerZotero(
  username: string,
  control: ZoteroControl,
): Promise<string> {
  const response = await fetch(
    `${fakeZoteroOrigin()}/_fake/${encodeURIComponent(username)}`,
    { method: "POST", body: JSON.stringify(control) },
  );
  if (!response.ok) {
    throw new Error(
      `The fake Zotero refused ${control.kind}: ${await response.text()}`,
    );
  }
  return z.string().parse(await response.json());
}

// Whether Zotero still honors the API key.
async function isZoteroKeyLive(apiKey: string): Promise<boolean> {
  const { ok } = await fetch(`${fakeZoteroOrigin()}/keys/current`, {
    headers: [
      ["Zotero-API-Version", "3"],
      ["Zotero-API-Key", apiKey],
    ],
  });
  return ok;
}

// Opens Zotero's authorize page at authorizeUrl and answers it as the
// Zotero user with username would: the callback address Zotero sends them
// back to.
async function answerZoteroAuthorization(
  authorizeUrl: string,
  username: string,
  decision: "accept" | "deny",
): Promise<URL> {
  const page = await fetch(authorizeUrl);
  if (!page.ok) {
    throw new Error(`The authorize page answered ${await page.text()}`);
  }
  const token = new URL(authorizeUrl).searchParams.get("oauth_token") ?? "";
  const answer = await fetch(authorizeUrl, {
    method: "POST",
    body: new URLSearchParams([
      ["oauth_token", token],
      ["username", username],
      ["decision", decision],
    ]),
    redirect: "manual",
  });
  const location = answer.headers.get("location");
  if (location === null) {
    throw new Error("Zotero sent the user nowhere");
  }
  return new URL(location);
}

export {
  answerZoteroAuthorization,
  fakeZoteroOrigin,
  isZoteroKeyLive,
  steerZotero,
};
