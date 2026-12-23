// How Drudgery's Downfall reaches Zotero's Web API v3
// (https://www.zotero.org/support/dev/web_api/v3/basics): its headers,
// pages and failures. The files beside this one give the calls, and none
// changes the library. A failure is a ZoteroError that names what it means
// for the caller; the key and tokens never appear in one.

import { z } from "zod";
import { readZoteroOrigins } from "@/server/shared/env.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

// How long one Zotero request may take before it counts as Zotero not
// answering. It only fails a request; nothing waits on it.
const REQUEST_DEADLINE_MS = 20_000;
// The most objects Zotero returns in one page.
const PAGE_SIZE = 100;
// The HTTP statuses that mean something to a caller.
const STATUS = {
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
} as const;
// What a failed Zotero call means: the key no longer works or lacks a
// permission ("access-ended"), the object is gone ("missing"), or Zotero
// didn't answer usefully ("unavailable").
type ZoteroProblemKind = "access-ended" | "missing" | "unavailable";

class ZoteroError extends Error {
  readonly kind: ZoteroProblemKind;

  constructor(
    kind: ZoteroProblemKind,
    options: ErrorOptions & { readonly operation: string },
  ) {
    super(`Zotero ${kind} in ${options.operation}`, options);
    this.name = "ZoteroError";
    this.kind = kind;
  }
}

// A key to one user's personal library.
interface ZoteroKey {
  readonly apiKey: string;
  readonly zoteroUserId: string;
}

// The response, or a ZoteroError when the request failed or Zotero
// answered with a status that means one.
async function send(
  operation: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_DEADLINE_MS),
    });
  } catch (error) {
    logFailure("zotero-error", "unavailable", operation, error);
    throw new ZoteroError("unavailable", { operation, cause: error });
  }
  if (response.ok) {
    return response;
  }
  const { status } = response;
  let kind: ZoteroProblemKind = "unavailable";
  if (status === STATUS.forbidden || status === STATUS.unauthorized) {
    kind = "access-ended";
  } else if (status === STATUS.notFound) {
    kind = "missing";
  }
  const failure = new ZoteroError(kind, {
    operation: `${operation}, HTTP ${status}`,
  });
  if (kind === "unavailable") {
    logFailure("zotero-error", kind, operation, failure);
  }
  throw failure;
}

function apiHeaders(apiKey: string): Headers {
  const headers = new Headers();
  headers.set("Zotero-API-Version", "3");
  headers.set("Zotero-API-Key", apiKey);
  return headers;
}

async function jsonOf(operation: string, response: Response): Promise<unknown> {
  try {
    const body: unknown = await response.json();
    return body;
  } catch (error) {
    throw new ZoteroError("unavailable", { operation, cause: error });
  }
}

async function apiJson(
  operation: string,
  apiKey: string,
  path: string,
  query: Readonly<Record<string, string>> = {},
): Promise<{ readonly body: unknown; readonly total: number | undefined }> {
  const url = new URL(`${readZoteroOrigins().api}${path}`);
  for (const [name, value] of Object.entries(query)) {
    url.searchParams.set(name, value);
  }
  const response = await send(operation, url.toString(), {
    headers: apiHeaders(apiKey),
  });
  const body = await jsonOf(operation, response);
  const total = z.coerce
    .number()
    .int()
    .safeParse(response.headers.get("Total-Results") ?? undefined).data;
  return { body, total };
}

function parsed<T>(operation: string, schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ZoteroError("unavailable", { operation, cause: result.error });
  }
  return result.data;
}

// The objects on every page of a multi-object request, in order. Each page
// waits for the one before it, since Zotero asks clients to keep few
// requests in flight.
async function allPages(
  operation: string,
  apiKey: string,
  {
    path,
    query,
  }: {
    readonly path: string;
    readonly query: Readonly<Record<string, string>>;
  },
): Promise<unknown[]> {
  const objects: unknown[] = [];
  let hasMore = true;
  while (hasMore) {
    const { body, total } = await apiJson(operation, apiKey, path, {
      ...query,
      limit: String(PAGE_SIZE),
      start: String(objects.length),
    });
    const page = parsed(operation, z.array(z.unknown()), body);
    objects.push(...page);
    hasMore = page.length > 0 && total !== undefined && objects.length < total;
  }
  return objects;
}

function libraryPath({ zoteroUserId }: ZoteroKey): string {
  return `/users/${encodeURIComponent(zoteroUserId)}`;
}

export type { ZoteroKey };
export {
  allPages,
  apiHeaders,
  apiJson,
  libraryPath,
  parsed,
  send,
  ZoteroError,
};
