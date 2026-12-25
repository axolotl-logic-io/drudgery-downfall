// How Drudgery's Downfall reaches Zotero's Web API v3
// (https://www.zotero.org/support/dev/web_api/v3/basics): its headers,
// pages and failures. The files beside this one give the calls, and none
// changes the library. A failure is a ZoteroError that names what it means
// for the caller; the key and tokens never appear in one.

import { z } from "zod";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import { readZoteroOrigins } from "@/server/shared/env.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

// How long one Zotero request may take before it counts as Zotero not
// answering. The user who started it waits that long.
const REQUEST_DEADLINE_MS = 20_000;
// How long all the requests of one LibraryReading may take. Vercel stops the
// function after 60 seconds (vercel.json), so this leaves time to save what
// they found, or why they failed.
const READING_DEADLINE_MS = 45_000;
// The longest pause that Zotero can ask for between two requests of a
// LibraryReading. A longer one ends the reading.
const LONGEST_PAUSE_MS = 10_000;
// The most objects Zotero returns in one page.
const PAGE_SIZE = 100;
// How many times a list is read, at most, when the library changes between its
// pages.
const MOST_PASSES = 3;

// A key to one user's personal library.
interface ZoteroKey {
  readonly apiKey: string;
  readonly zoteroUserId: string;
}

// Logs that a call failed for a reason at Zotero, and the error to throw for
// it. problem says why in our own words, and never quotes the answer, which can
// hold a token or someone's library.
function loggedFailure(
  kind: "busy" | "too-large" | "unavailable",
  operation: string,
  problem: string,
): ZoteroError {
  const failure = new ZoteroError(kind, {
    operation: `${operation}, ${problem}`,
  });
  logFailure("zotero-error", kind, operation, failure);
  return failure;
}

// Whether Zotero refused the request because it wants fewer of them.
function isRateLimit({ status, headers }: Response): boolean {
  return (
    status === HTTP_STATUS.tooManyRequests ||
    (status === HTTP_STATUS.serviceUnavailable && headers.has("Retry-After"))
  );
}

// The response, or a ZoteroError when the request failed or Zotero
// answered with a status that means one.
async function send(
  operation: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const signals = [AbortSignal.timeout(REQUEST_DEADLINE_MS)];
  if (init.signal) {
    signals.push(init.signal);
  }
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any(signals),
    });
  } catch (error) {
    logFailure("zotero-error", "unavailable", operation, error);
    throw new ZoteroError("unavailable", { operation, cause: error });
  }
  const { status } = response;
  if (response.ok || status === HTTP_STATUS.notModified) {
    return response;
  }
  const answer = `HTTP ${status}`;
  if (status === HTTP_STATUS.forbidden || status === HTTP_STATUS.unauthorized) {
    throw new ZoteroError("access-ended", {
      operation: `${operation}, ${answer}`,
    });
  }
  if (status === HTTP_STATUS.notFound) {
    throw new ZoteroError("missing", { operation: `${operation}, ${answer}` });
  }
  throw loggedFailure(
    isRateLimit(response) ? "busy" : "unavailable",
    operation,
    answer,
  );
}

function apiHeaders(apiKey: string): Headers {
  const headers = new Headers();
  headers.set("Zotero-API-Version", "3");
  headers.set("Zotero-API-Key", apiKey);
  return headers;
}

// The response's body, or a ZoteroError when the connection dropped or timed
// out while it came.
async function textOf(operation: string, response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    logFailure("zotero-error", "unavailable", operation, error);
    throw new ZoteroError("unavailable", { operation, cause: error });
  }
}

async function jsonOf(operation: string, response: Response): Promise<unknown> {
  const text = await textOf(operation, response);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    // The parser's own error quotes the text, so it isn't passed on.
    body = undefined;
  }
  // JSON has no undefined, so this is text that couldn't be parsed.
  if (body === undefined) {
    throw loggedFailure("unavailable", operation, "answer is not JSON");
  }
  return body;
}

// The body as the schema reads it, or a ZoteroError that names the fields that
// don't fit, without what they hold.
function parsed<T>(operation: string, schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = result.error.issues.map(
      ({ code, path }) => `${code} at "${path.join(".")}"`,
    );
    throw loggedFailure(
      "unavailable",
      operation,
      `answer has ${fields.join(", ")}`,
    );
  }
  return result.data;
}

// The Backoff header, or 0 without one.
const PAUSE_SECONDS = z.coerce.number().nonnegative().catch(0);

// What Zotero says beside a page of objects: how many there are on all pages,
// and the library's version, which any change to it raises.
const PAGE_HEADERS = z.object({
  total: z.string().min(1).transform(Number).pipe(z.number().int()),
  version: z.string(),
});

// The objects of a list, and the library's version when they were read.
interface LibraryList {
  readonly objects: readonly unknown[];
  readonly version: string;
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// One sync, one import or one list of collections: requests to the key's
// library that share a deadline, and that pause when Zotero asks them to.
class LibraryReading {
  readonly #key: ZoteroKey;
  readonly #deadline: AbortSignal = AbortSignal.timeout(READING_DEADLINE_MS);
  // How long Zotero asked to wait before the next request.
  #pauseMs = 0;

  constructor(key: ZoteroKey) {
    this.#key = key;
  }

  // The answer for the path in the library. Its body is undefined when the
  // library hasn't changed since the version since.
  async read(
    operation: string,
    path: string,
    query: Readonly<Record<string, string>> = {},
    since?: string,
  ): Promise<{ readonly body: unknown; readonly headers: Headers }> {
    if (this.#pauseMs > LONGEST_PAUSE_MS) {
      throw loggedFailure("busy", operation, `Backoff of ${this.#pauseMs} ms`);
    }
    if (this.#pauseMs > 0) {
      await waitFor(this.#pauseMs);
    }
    const { apiKey, zoteroUserId } = this.#key;
    const url = new URL(
      `${readZoteroOrigins().api}/users/${encodeURIComponent(zoteroUserId)}${path}`,
    );
    for (const [name, value] of Object.entries(query)) {
      url.searchParams.set(name, value);
    }
    const requestHeaders = apiHeaders(apiKey);
    if (since !== undefined) {
      requestHeaders.set("If-Modified-Since-Version", since);
    }
    const response = await send(operation, url.toString(), {
      headers: requestHeaders,
      signal: this.#deadline,
    });
    const { headers, status } = response;
    this.#pauseMs = PAUSE_SECONDS.parse(headers.get("Backoff")) * MS_PER_SECOND;
    if (since !== undefined && status === HTTP_STATUS.notModified) {
      return { body: undefined, headers };
    }
    return { body: await jsonOf(operation, response), headers };
  }

  // The objects on every page for the path, in order. None, with since as the
  // version, when the library hasn't changed since then.
  async readAll(
    operation: string,
    path: string,
    query: Readonly<Record<string, string>> = {},
    since?: string,
  ): Promise<LibraryList> {
    for (let pass = 0; pass < MOST_PASSES; pass += 1) {
      const list = await this.#readPages(operation, path, query, since);
      if (list !== undefined) {
        return list;
      }
    }
    throw loggedFailure(
      "unavailable",
      operation,
      "library changed between its pages",
    );
  }

  // Reads the pages once. Undefined when the library changed between two of
  // them: an object that moved to another page would then be missing or there
  // twice. Each page waits for the one before it, since Zotero asks clients to
  // keep few requests in flight.
  async #readPages(
    operation: string,
    path: string,
    query: Readonly<Record<string, string>>,
    since: string | undefined,
  ): Promise<LibraryList | undefined> {
    const objects: unknown[] = [];
    let firstVersion: string | undefined;
    while (true) {
      const { body, headers } = await this.read(
        operation,
        path,
        {
          ...query,
          limit: String(PAGE_SIZE),
          start: String(objects.length),
        },
        since,
      );
      if (since !== undefined && body === undefined) {
        return { objects: [], version: since };
      }
      const { total, version } = parsed(operation, PAGE_HEADERS, {
        total: headers.get("Total-Results") ?? undefined,
        version: headers.get("Last-Modified-Version") ?? undefined,
      });
      if (total > MOST_ZOTERO_OBJECTS) {
        throw loggedFailure("too-large", operation, `list of ${total}`);
      }
      firstVersion ??= version;
      if (version !== firstVersion) {
        return undefined;
      }
      const page = parsed(operation, z.array(z.unknown()), body);
      objects.push(...page);
      if (objects.length >= total) {
        return { objects, version };
      }
      if (page.length === 0) {
        throw loggedFailure("unavailable", operation, "page has no objects");
      }
    }
  }
}

export type { ZoteroKey };
export { apiHeaders, jsonOf, LibraryReading, parsed, send, textOf };
