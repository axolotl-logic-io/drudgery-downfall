import { describe, expect, test, vi } from "vitest";
import { smokeChecks } from "#scripts/release/smoke-checks.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";

describe("smoke checks", () => {
  test("rejects the page texture redirected to sign-in", async () => {
    const failures = await smokeChecks(
      "https://example.test",
      (url: string): Promise<Response> => {
        if (new URL(url).pathname === "/textures/cloth.webp") {
          return Promise.resolve(
            new Response(null, {
              status: 307,
              headers: { location: "/login" },
            }),
          );
        }
        return Promise.resolve(new Response(null, { status: 503 }));
      },
    );

    expect(failures).toContain(
      "GET /textures/cloth.webp: answered 307, expected 200",
    );
  });

  test("requires the page texture to be publicly served as WebP", async () => {
    const path = "/textures/cloth.webp";
    const failures = await smokeChecks(
      "https://example.test",
      (url: string): Promise<Response> => {
        if (new URL(url).pathname === path) {
          return Promise.resolve(
            new Response("sign in", {
              headers: { "content-type": "text/html" },
            }),
          );
        }
        return Promise.resolve(new Response(null, { status: 503 }));
      },
    );

    expect(failures).toContain(`GET ${path}: expected a WebP image`);
  });

  test("rejects a site that can't read its database", async () => {
    const failures = await smokeChecks(
      "https://example.test",
      (url: string): Promise<Response> => {
        let status: number = HTTP_STATUS.ok;
        if (new URL(url).pathname.startsWith("/api/timer/")) {
          status = HTTP_STATUS.internalServerError;
        }
        return Promise.resolve(new Response(null, { status }));
      },
    );

    expect(failures).toContain(
      "GET /api/timer/[account]: answered 500, expected 200",
    );
  });

  test("reads or cancels every response body, so no connection stays open", async () => {
    const responses: Response[] = [];
    await smokeChecks("https://example.test", (): Promise<Response> => {
      const response = new Response("body", { status: 200 });
      responses.push(response);
      return Promise.resolve(response);
    });

    expect(responses.length).toBeGreaterThan(0);
    expect(responses.filter((response) => !response.bodyUsed)).toStrictEqual(
      [],
    );
  });

  test("reports an expired request deadline and continues checking", async () => {
    const deadline = vi.spyOn(AbortSignal, "timeout");
    deadline.mockReturnValueOnce(
      AbortSignal.abort(new DOMException("Deadline expired", "TimeoutError")),
    );
    const failures = await smokeChecks(
      "https://example.test",
      async (_url: string, { signal }: RequestInit): Promise<Response> => {
        await Promise.resolve();
        signal?.throwIfAborted();
        return new Response(null, { status: 503 });
      },
    );

    expect(failures).toContain("GET /login: request failed: Deadline expired");
  });
});
