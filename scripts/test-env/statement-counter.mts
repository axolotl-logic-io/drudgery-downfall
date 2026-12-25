// Counts the database statements of each labelled request to the site
// that Playwright tests (statement-report.mts). Only that site loads this file.

// Next's storage modules need the globals that this one sets.
import "next/dist/server/node-environment-baseline.js";
import { AsyncLocalStorage } from "node:async_hooks";
import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from "node:http";
import {
  type RequestStore,
  type WorkUnitStore,
  workUnitAsyncStorage,
} from "next/dist/server/app-render/work-unit-async-storage.external.js";
import { getCacheHandler } from "next/dist/server/use-cache/handlers.js";
import pg from "pg";
import {
  EMPTY_CACHE_HEADER,
  type RequestStatements,
  type SentStatement,
  STATEMENT_LABEL_HEADER,
  STATEMENT_REPORT_PATH,
} from "./statement-report.mts";

interface CountedRequest extends RequestStatements {
  readonly statements: SentStatement[];
  readonly finished: Promise<void>;
  readonly startedAt: number;
  readonly hasEmptyCache: boolean;
  // Next's own record of the request, which says whether the action or the
  // page is running.
  store?: RequestStore;
}

// What every transaction sends around its own statements.
const TRANSACTION_EDGE = /^\s*(?:begin|commit|set local)\b/iu;

const currentRequest = new AsyncLocalStorage<CountedRequest>();
const requestsByLabel = new Map<string, CountedRequest[]>();

function textOf(query: unknown): string {
  if (typeof query === "object" && query !== null && "text" in query) {
    return String(query.text);
  }
  return String(query);
}

function count(request: CountedRequest | undefined, query: unknown): void {
  const text = textOf(query);
  if (request !== undefined && !TRANSACTION_EDGE.test(text)) {
    request.statements.push({
      text,
      isRender: request.store?.phase === "render",
    });
  }
}

// Counts a checked-out client's statements for the request that asked for
// it, until the client returns to the pool.
function countClient(client: pg.PoolClient, request: CountedRequest): void {
  const { query, release } = client;
  Object.assign(client, {
    query(...args: unknown[]): unknown {
      count(request, args[0]);
      return Reflect.apply(query, client, args);
    },
    release(error?: Error | boolean): void {
      client.query = query;
      release(error);
    },
  });
}

// Counts at the pool rather than at its clients. When the pool is full, a
// client's callback can run in the context of the request that released it.
function countPoolStatements(): void {
  const { query } = pg.Pool.prototype;
  const connect: (this: pg.Pool, ...args: unknown[]) => Promise<pg.PoolClient> =
    pg.Pool.prototype.connect;
  Object.assign(pg.Pool.prototype, {
    query(this: pg.Pool, ...args: unknown[]): unknown {
      count(currentRequest.getStore(), args[0]);
      return Reflect.apply(query, this, args);
    },
    connect(this: pg.Pool, ...args: unknown[]): unknown {
      const request = currentRequest.getStore();
      // The pool passes a callback when it connects for its own query.
      if (request === undefined || args.length > 0) {
        return connect.apply(this, args);
      }
      return connect.call(this).then((client: pg.PoolClient): pg.PoolClient => {
        countClient(client, request);
        return client;
      });
    },
  });
}

// Next enters its record of the request before the action and before the
// page. Cached reads enter records of their own, which don't name it.
function watchRequestStores(): void {
  const { run } = workUnitAsyncStorage;
  Object.assign(workUnitAsyncStorage, {
    // Leaving every record, as Next does to log, enters undefined.
    run(store: WorkUnitStore | undefined, ...rest: unknown[]): unknown {
      const request = currentRequest.getStore();
      if (request !== undefined && store?.type === "request") {
        request.store = store;
      }
      return Reflect.apply(run, workUnitAsyncStorage, [store, ...rest]);
    },
  });
}

// Hides what earlier requests kept from a request that asks for an empty
// cache. It still shares its own reads between its components.
function hideKeptReads(): void {
  const cache = getCacheHandler("default");
  if (cache === undefined) {
    throw new Error("Next has no cache for kept reads");
  }
  const get = cache.get.bind(cache);
  cache.get = async (...args): ReturnType<typeof get> => {
    const entry = await get(...args);
    const request = currentRequest.getStore();
    if (
      entry !== undefined &&
      request?.hasEmptyCache === true &&
      entry.timestamp < request.startedAt
    ) {
      return undefined;
    }
    return entry;
  };
}

function labelOf(request: IncomingMessage): string | undefined {
  const { [STATEMENT_LABEL_HEADER]: label } = request.headers;
  if (typeof label === "string") {
    return label;
  }
  return undefined;
}

function countedRequest(
  request: IncomingMessage,
  response: ServerResponse,
): CountedRequest {
  const finished = Promise.withResolvers<void>();
  response.once("close", finished.resolve);
  return {
    method: request.method ?? "",
    path: request.url ?? "",
    isAction: request.headers["next-action"] !== undefined,
    statements: [],
    finished: finished.promise,
    startedAt: performance.timeOrigin + performance.now(),
    hasEmptyCache: request.headers[EMPTY_CACHE_HEADER] !== undefined,
  };
}

// Answers a label's requests once each has its whole response, and forgets
// them.
async function report(label: string, response: ServerResponse): Promise<void> {
  const requests = requestsByLabel.get(label) ?? [];
  await Promise.all(requests.map(({ finished }) => finished));
  requestsByLabel.delete(label);
  response.setHeader("content-type", "application/json").end(
    JSON.stringify(
      requests.map(
        ({ method, path, isAction, statements }): RequestStatements => ({
          method,
          path,
          isAction,
          statements,
        }),
      ),
    ),
  );
}

// Handles requests as handle does, and counts the statements of the
// labelled ones. Called once, when the site is ready.
function countStatements(handle: RequestListener): RequestListener {
  countPoolStatements();
  watchRequestStores();
  hideKeptReads();
  return (request: IncomingMessage, response: ServerResponse): void => {
    const label = labelOf(request);
    if (label === undefined) {
      handle(request, response);
      return;
    }
    if (request.url === STATEMENT_REPORT_PATH) {
      report(label, response).catch(() => response.destroy());
      return;
    }
    const counted = countedRequest(request, response);
    requestsByLabel.set(label, [
      ...(requestsByLabel.get(label) ?? []),
      counted,
    ]);
    currentRequest.run(counted, () => handle(request, response));
  };
}

export { countStatements };
