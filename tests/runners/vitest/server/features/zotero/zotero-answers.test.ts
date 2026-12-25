// Answers from Zotero that can't be read, lists in several pages, and a Zotero
// that wants fewer requests. A call that can't be read fails as when Zotero is
// unavailable, and the log says why without quoting the answer, which can hold
// someone's library.
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_SECOND } from "@/constants/shared/time.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-error.ts";
import { readCollections } from "@/server/features/zotero/api/zotero-library.ts";

// How often a list is read while its library keeps changing, and how many pages
// each time.
const PASSES = 3;
const PAGES = 2;
// The pause that Zotero asks for between two pages.
const PAUSE_MS = 5000;
const PRIVATE = "Letters-to-Ada";
const KEY = { apiKey: "secret-api-key", zoteroUserId: "123" };

// How a read of the user's collections fails when Zotero gives this answer, and
// what it logs.
async function readWith(
  answer: Response,
): Promise<{ readonly failure: unknown; readonly logged: string }> {
  const log = spyOnErrorLog();
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  const [read] = await Promise.allSettled([readCollections(KEY)]);
  return {
    failure: read.status === "rejected" && read.reason,
    logged: log.mock.calls.flat().join(" "),
  };
}

// A page of the user's collections as Zotero sends it: one of two pages.
function pageOf(
  names: readonly string[],
  headers: Readonly<Record<string, string>> = {},
): Response {
  return new Response(
    JSON.stringify(names.map((name) => ({ key: "BOTANY01", data: { name } }))),
    {
      headers: Object.entries({
        "last-modified-version": "1",
        "total-results": "2",
        ...headers,
      }),
    },
  );
}

describe("answers from Zotero that can't be read", () => {
  test.for([
    {
      answer: "text that isn't JSON",
      body: `<p>${PRIVATE}</p>`,
      reason: "answer is not JSON",
    },
    {
      answer: "JSON without the fields it should have",
      body: JSON.stringify([{ key: PRIVATE, data: { name: [PRIVATE] } }]),
      reason: "data.name",
    },
  ])("$answer is logged without its content", async ({ body, reason }) => {
    const { failure, logged } = await readWith(
      new Response(body, {
        headers: [
          ["Last-Modified-Version", "1"],
          ["Total-Results", "1"],
        ],
      }),
    );

    expect(failure).toBeInstanceOf(ZoteroError);
    expect(logged).toContain("[zotero-error] unavailable in readCollections");
    expect(logged).toContain(reason);
    expect(logged).not.toContain(PRIVATE);
    expect(logged).not.toContain(KEY.apiKey);
    expect(logged).not.toContain(KEY.zoteroUserId);
  });

  test("an answer that stops part way is logged", async () => {
    const stopped = new ReadableStream({
      start(controller: ReadableStreamDefaultController<Uint8Array>): void {
        controller.enqueue(new TextEncoder().encode(PRIVATE));
        controller.error(new TypeError("terminated"));
      },
    });
    const { failure, logged } = await readWith(new Response(stopped));

    expect(failure).toBeInstanceOf(ZoteroError);
    expect(logged).toContain("[zotero-error] unavailable in readCollections");
    expect(logged).toContain("terminated");
    expect(logged).not.toContain(PRIVATE);
  });
});

describe("a list that Zotero gives in pages", () => {
  test.for([
    [
      "doesn't say how long it is",
      pageOf(["Botany"], { "total-results": "" }),
      "unavailable",
    ],
    [
      "is too long",
      pageOf(["Botany"], { "total-results": "10001" }),
      "too-large",
    ],
    ["ends too soon", pageOf([]), "unavailable"],
  ] as const)("a list that %s is refused", async ([, answer, kind]) => {
    const { failure } = await readWith(answer);

    expect(failure).toMatchObject({ kind });
  });

  test("a list is read again when the library changes between its pages", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(pageOf(["Botany"]))
      .mockResolvedValueOnce(
        pageOf(["Gardens"], { "last-modified-version": "2" }),
      )
      .mockResolvedValueOnce(
        pageOf(["Floods", "Gardens"], { "last-modified-version": "2" }),
      );

    await expect(readCollections(KEY)).resolves.toMatchObject([
      { name: "Floods" },
      { name: "Gardens" },
    ]);
  });

  test("a list whose library never stops changing is refused", async () => {
    spyOnErrorLog();
    let version = 0;
    const requests = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      version += 1;
      return Promise.resolve(
        pageOf(["Botany"], { "last-modified-version": String(version) }),
      );
    });

    await expect(readCollections(KEY)).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect(requests).toHaveBeenCalledTimes(PASSES * PAGES);
  });

  test("the pages share one deadline", async () => {
    spyOnErrorLog();
    const deadline = new AbortController();
    // The reading's own deadline is the first one made.
    vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(deadline.signal);
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(pageOf(["Botany"]))
      .mockImplementationOnce((_input, init) => {
        deadline.abort();
        init?.signal?.throwIfAborted();
        return Promise.resolve(pageOf(["Gardens"]));
      });

    await expect(readCollections(KEY)).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});

describe("a Zotero that wants fewer requests", () => {
  test.for([
    { status: HTTP_STATUS.tooManyRequests, headers: [], kind: "busy" },
    {
      status: HTTP_STATUS.serviceUnavailable,
      headers: [["Retry-After", "60"]],
      kind: "busy",
    },
    {
      status: HTTP_STATUS.serviceUnavailable,
      headers: [],
      kind: "unavailable",
    },
  ] satisfies {
    status: number;
    headers: [string, string][];
    kind: string;
  }[])(
    "status $status with $headers is $kind",
    async ({ status, headers, kind }) => {
      const { failure } = await readWith(new Response("", { status, headers }));

      expect(failure).toMatchObject({ kind });
    },
  );

  test("the next page waits as long as Zotero asks", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const requests = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        pageOf(["Botany"], { backoff: String(PAUSE_MS / MS_PER_SECOND) }),
      )
      .mockResolvedValueOnce(pageOf(["Gardens"]));
    try {
      const read = readCollections(KEY);
      await vi.advanceTimersByTimeAsync(PAUSE_MS - 1);

      expect(requests).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1);

      await expect(read).resolves.toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("a longer pause than a reader waits ends the list", async () => {
    const { failure } = await readWith(pageOf(["Botany"], { backoff: "11" }));

    expect(failure).toMatchObject({ kind: "busy" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
