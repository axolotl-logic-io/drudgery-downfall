import { z } from "zod";
import { readZoteroOrigins } from "@/server/shared/env.ts";
import type { ZoteroControl } from "./fake-zotero-controls.ts";

const FAKE_ZOTERO_HOST = "http://127.0.0.1:";

function fakeZoteroOrigin(): string {
  const { api } = readZoteroOrigins();
  if (!api.startsWith(FAKE_ZOTERO_HOST)) {
    throw new Error(`The fake Zotero didn't start; Zotero is at ${api}`);
  }
  return api;
}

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

async function isZoteroKeyLive(apiKey: string): Promise<boolean> {
  const { ok } = await fetch(`${fakeZoteroOrigin()}/keys/current`, {
    headers: [
      ["Zotero-API-Version", "3"],
      ["Zotero-API-Key", apiKey],
    ],
  });
  return ok;
}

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
