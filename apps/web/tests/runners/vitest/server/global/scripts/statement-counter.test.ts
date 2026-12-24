// The Playwright site's statement counter, over HTTP and against the test
// database.
import { AsyncLocalStorage } from "node:async_hooks";
import {
  createServer,
  type IncomingMessage,
  type RequestListener,
} from "node:http";
import {
  type WorkUnitStore,
  workUnitAsyncStorage,
} from "next/dist/server/app-render/work-unit-async-storage.external.js";
import { createRequestStore } from "next/dist/server/async-storage/request-store.js";
import {
  getCacheHandler,
  initializeCacheHandlers,
} from "next/dist/server/use-cache/handlers.js";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import { readDatabaseUrl } from "@/server/shared/env.ts";
import { countStatements } from "../../../../../../scripts/test-env/statement-counter.mts";
import {
  EMPTY_CACHE_HEADER,
  type RequestStatements,
  STATEMENT_LABEL_HEADER,
  STATEMENT_REPORT_PATH,
} from "../../../../../../scripts/test-env/statement-report.mts";
import { listenForTests } from "../../../../../../scripts/test-env/test-http.mts";

// Outside its server, Next's own storage throws.
vi.mock(
  import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  async (importOriginal) => ({
    ...(await importOriginal()),
    workUnitAsyncStorage: new AsyncLocalStorage<WorkUnitStore>(),
  }),
);

const CACHE_BYTES = 10_000;
const REQUESTS_AT_ONCE = 8;

// One client, so every request waits for another's.
const pool = new pg.Pool({
  connectionString: readDatabaseUrl(),
  allowExitOnIdle: true,
  max: 1,
});

async function writeInTransaction(name: string): Promise<void> {
  const client = await pool.connect();
  await client.query("begin");
  await client.query(`select '${name} locks'`);
  await client.query({ text: `select '${name} writes'` });
  await client.query("commit");
  client.release();
}

async function actThenRender(request: IncomingMessage): Promise<void> {
  const store = createRequestStore({
    phase: "action",
    headers: request.headers,
    url: { pathname: "/act" },
    rootParams: {},
    implicitTags: { tags: [], expirationsByCacheKind: new Map() },
    resumeDataCache: null,
    previewProps: undefined,
    onUpdateCookies: undefined,
    isHmrRefresh: false,
    serverComponentsHmrCache: undefined,
    hmrRefreshHash: undefined,
    stagedFallbackParams: undefined,
  });
  await workUnitAsyncStorage.run(store, () => writeInTransaction("action"));
  store.phase = "render";
  await workUnitAsyncStorage.run(store, () => pool.query("select 'page'"));
  // Next leaves its records to log an error. The site must still answer.
  await workUnitAsyncStorage.exit(() => pool.query("select 'log'"));
}

async function keepOrRead(): Promise<void> {
  const cache = getCacheHandler("default");
  if ((await cache?.get("read", [])) !== undefined) {
    return;
  }
  await pool.query("select 'read'");
  await cache?.set(
    "read",
    Promise.resolve({
      value: new Blob(["kept"]).stream(),
      tags: [],
      stale: 0,
      timestamp: performance.timeOrigin + performance.now(),
      expire: SECONDS_PER_DAY,
      revalidate: SECONDS_PER_DAY,
    }),
  );
}

async function answer(request: IncomingMessage): Promise<void> {
  const [, page = "", name = ""] = (request.url ?? "").split("/");
  if (page === "act") {
    await actThenRender(request);
  } else if (page === "read") {
    await keepOrRead();
    await keepOrRead();
  } else {
    await Promise.all([
      writeInTransaction(name),
      pool.query(`select '${name} reads'`),
    ]);
  }
}

let handle: RequestListener | undefined;
const server = createServer((request, response) => handle?.(request, response));
let origin = "";

async function send(
  label: string,
  path: string,
  headers: Readonly<Record<string, string>> = {},
): Promise<Response> {
  const response = await fetch(`${origin}${path}`, {
    headers: { ...headers, [STATEMENT_LABEL_HEADER]: label },
  });
  await response.clone().text();
  return response;
}

async function statementsOf(label: string): Promise<string[]> {
  const response = await send(label, STATEMENT_REPORT_PATH);
  const requests: readonly RequestStatements[] = await response.json();
  return requests.flatMap(({ statements }) =>
    statements.map(({ text, isRender }) => `${text} ${isRender}`),
  );
}

beforeAll(async () => {
  initializeCacheHandlers(CACHE_BYTES);
  handle = countStatements((request, response) => {
    answer(request).then(
      () => response.end(),
      () => response.destroy(),
    );
  });
  origin = await listenForTests(server);
});

afterAll(async () => {
  await server[Symbol.asyncDispose]();
  await pool.end();
});

describe("the test server's statement counter", () => {
  test("requests that share one client each get their own statements, without BEGIN and COMMIT", async () => {
    const labels = Array.from(
      { length: REQUESTS_AT_ONCE },
      (_, index) => `shared-${index}`,
    );
    await Promise.all(labels.map((label) => send(label, `/write/${label}`)));

    const counted = await Promise.all(labels.map(statementsOf));

    expect(counted.map((texts) => texts.sort())).toStrictEqual(
      labels.map((label) => [
        `select '${label} locks' false`,
        `select '${label} reads' false`,
        `select '${label} writes' false`,
      ]),
    );
  });

  test("an action's statements are told apart from its re-render's", async () => {
    await send("act", "/act");

    await expect(statementsOf("act")).resolves.toStrictEqual([
      "select 'action locks' false",
      "select 'action writes' false",
      "select 'page' true",
      "select 'log' true",
    ]);
  });

  test("an empty cache hides earlier requests' reads and keeps its own", async () => {
    await send("first", "/read");
    await send("kept", "/read");
    await send("empty", "/read", { [EMPTY_CACHE_HEADER]: "1" });

    await expect(statementsOf("first")).resolves.toHaveLength(1);
    await expect(statementsOf("kept")).resolves.toHaveLength(0);
    await expect(statementsOf("empty")).resolves.toHaveLength(1);
  });

  test("a label's requests are forgotten once they are read", async () => {
    await send("once", "/act");
    await statementsOf("once");

    await expect(statementsOf("once")).resolves.toStrictEqual([]);
  });
});
