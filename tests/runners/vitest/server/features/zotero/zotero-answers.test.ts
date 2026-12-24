// Answers from Zotero that can't be read: the call fails as when Zotero is
// unavailable, and the log says why without quoting the answer, which can hold
// someone's library.
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { readCollections } from "@/server/features/zotero/api/zotero-library.ts";
import { ZoteroError } from "@/server/features/zotero/api/zotero-request.ts";

const PRIVATE = "Letters-to-Ada";
const KEY = { apiKey: "secret-api-key", zoteroUserId: "123" };

// How a read of the user's collections fails when Zotero gives this answer, and
// what it logs.
async function readWith(
  answer: Response,
): Promise<{ readonly failure: unknown; readonly logged: string }> {
  const log = spyOnErrorLog();
  const request = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer);
  try {
    const [read] = await Promise.allSettled([readCollections(KEY)]);
    return {
      failure: read.status === "rejected" && read.reason,
      logged: log.mock.calls.flat().join(" "),
    };
  } finally {
    request.mockRestore();
    log.mockRestore();
  }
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
    const { failure, logged } = await readWith(new Response(body));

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
