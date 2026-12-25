import { z } from "zod";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import { readZoteroOrigins } from "@/server/shared/env.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

const REQUEST_DEADLINE_MS = 20_000;
// Leaves time to save the result within Vercel's 60 seconds (vercel.json).
const READING_DEADLINE_MS = 45_000;
const LONGEST_PAUSE_MS = 10_000;
const PAGE_SIZE = 100;
const MOST_PASSES = 3;

interface ZoteroKey {
  readonly apiKey: string;
  readonly zoteroUserId: string;
}

// problem must never quote Zotero's answer, which can hold a token or someone's
// library.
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

function isRateLimit({ status, headers }: Response): boolean {
  return (
    status === HTTP_STATUS.tooManyRequests ||
    (status === HTTP_STATUS.serviceUnavailable && headers.has("Retry-After"))
  );
}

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
    body = undefined;
  }
  if (body === undefined) {
    throw loggedFailure("unavailable", operation, "answer is not JSON");
  }
  return body;
}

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

const PAUSE_SECONDS = z.coerce.number().nonnegative().catch(0);

const PAGE_HEADERS = z.object({
  total: z.string().min(1).transform(Number).pipe(z.number().int()),
  version: z.string(),
});

interface LibraryList {
  readonly objects: readonly unknown[];
  readonly version: string;
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

class LibraryReading {
  readonly #key: ZoteroKey;
  readonly #deadline: AbortSignal = AbortSignal.timeout(READING_DEADLINE_MS);
  #pauseMs = 0;

  constructor(key: ZoteroKey) {
    this.#key = key;
  }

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
