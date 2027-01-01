import { describe, expect, test, vi } from "vitest";
import messages from "#messages/en.json" with { type: "json" };
import { smokeChecks } from "@/cli/drudgery-ops/features/release/smoke-checks.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

describe("smoke checks", () => {
  test("requires the page texture to be publicly served as WebP", async () => {
    const path = "/textures/cloth.webp";
    const failures = await smokeChecks("https://example.test", (url: string): Promise<Response> => {
      if (new URL(url).pathname === path) {
        return Promise.resolve(
          new Response("sign in", {
            headers: { "content-type": "text/html" },
          }),
        );
      }
      return Promise.resolve(new Response(null, { status: 503 }));
    });

    expect(failures).toContain(`GET ${path}: expected a WebP image`);
  });

  test("requires the sign-in page to show its introduction", async () => {
    const problem = `GET /login: the page does not contain "${messages.login.intro}"`;
    async function failuresFor(html: string): Promise<string[]> {
      return await smokeChecks("https://example.test", () => Promise.resolve(new Response(html)));
    }

    await expect(failuresFor(`<p>${messages.login.intro}</p>`)).resolves.not.toContain(problem);
    await expect(failuresFor(`<script>"${messages.login.intro}"</script>`)).resolves.toContain(
      problem,
    );
  });

  test.for([
    { status: 200, location: undefined, problem: "answered 200, expected 308" },
    { status: 307, location: "/login", problem: "answered 307, expected 308" },
    { status: 308, location: undefined, problem: "redirected with no Location header" },
    { status: 308, location: "/", problem: "redirected to /, expected /login" },
    { status: 308, location: "/login", problem: undefined },
  ])(
    "the old sign-up address must lead to the sign-in page for good: $status to $location",
    async ({ status, location, problem }) => {
      const failures = await smokeChecks("https://example.test", () =>
        Promise.resolve(
          new Response(null, { status, headers: location === undefined ? {} : { location } }),
        ),
      );

      expect(failures.filter((failure) => failure.startsWith("GET /signup"))).toStrictEqual(
        problem === undefined ? [] : [`GET /signup: ${problem}`],
      );
    },
  );

  test("rejects a site that can't read its database", async () => {
    const failures = await smokeChecks("https://example.test", (url: string): Promise<Response> => {
      let status: number = HTTP_STATUS.ok;
      if (new URL(url).pathname.startsWith("/api/timer/")) {
        status = HTTP_STATUS.internalServerError;
      }
      return Promise.resolve(new Response(null, { status }));
    });

    expect(failures).toContain("GET /api/timer/[account]: answered 500, expected 200");
  });

  test("reads or cancels every response body, so no connection stays open", async () => {
    const responses: Response[] = [];
    await smokeChecks("https://example.test", (): Promise<Response> => {
      const response = new Response("body", { status: 200 });
      responses.push(response);
      return Promise.resolve(response);
    });

    expect(responses.length).toBeGreaterThan(0);
    expect(responses.filter((response) => !response.bodyUsed)).toStrictEqual([]);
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
