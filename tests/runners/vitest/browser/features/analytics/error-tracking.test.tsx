import {
  afterEach,
  beforeEach,
  describe,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import HeaderError from "@/app/@header/error.tsx";
import {
  reportShownError,
  startErrorTracking,
} from "@/components/features/analytics/error-tracking.ts";
import { pageLoadId } from "@/components/features/analytics/page-load.ts";
import { PageError } from "@/components/features/site/page-error.tsx";
import { ERRORS_PATH } from "@/constants/features/analytics/analytics.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import {
  BROWSER_ERRORS,
  type BrowserError,
} from "@/domain/features/analytics/error-report.ts";

const GRIMOIRE_ID = "11111111-1111-4111-8111-111111111111";
const GRIMOIRE_PATH = `/grimoires/${GRIMOIRE_ID}`;
const SECRET = "marked";
const STACK_START = /^at /u;
const testPage = location.href;

// An import below starts error tracking, and Sentry then wraps the browser's
// fetch once, so the pretend server has to be there before the imports.
const { server, beacon } = vi.hoisted(() => {
  const pretendServer = vi.fn<typeof fetch>();
  const pretendBeacon = vi.fn<typeof navigator.sendBeacon>();
  globalThis.fetch = (
    ...request: Parameters<typeof fetch>
  ): Promise<Response> => pretendServer(...request);
  navigator.sendBeacon = (
    ...request: Parameters<typeof navigator.sendBeacon>
  ): boolean => pretendBeacon(...request);
  return { server: pretendServer, beacon: pretendBeacon };
});

function answer(status: number): Promise<Response> {
  return Promise.resolve(new Response(null, { status }));
}

beforeEach(() => {
  server.mockImplementation(() => answer(HTTP_STATUS.noContent));
  history.replaceState(null, "", GRIMOIRE_PATH);
  startErrorTracking();
});

afterEach(() => {
  history.replaceState(null, "", testPage);
});

function reports(): RequestInit[] {
  return server.mock.calls
    .filter(([address]) => address === ERRORS_PATH)
    .map(([, request]) => request ?? {});
}

function readBody({ body }: RequestInit): Promise<string> {
  return new Response(body ?? null).text();
}

async function sentText(): Promise<string> {
  return (await Promise.all(reports().map(readBody))).join("\n");
}

async function sentValues(): Promise<unknown[]> {
  const bodies = await Promise.all(reports().map(readBody));
  return bodies.map((body): unknown => JSON.parse(body));
}

async function sentErrors(): Promise<BrowserError[]> {
  const values = await sentValues();
  return values.flatMap((value) => BROWSER_ERRORS.parse(value).errors);
}

function reject(reason: unknown): void {
  const promise = Promise.resolve();
  dispatchEvent(
    new PromiseRejectionEvent("unhandledrejection", { promise, reason }),
  );
}

function withDigest(message: string, digest: string): Error {
  return Object.assign(new Error(message), { digest });
}

function withStack(stack: string): Error {
  return Object.assign(new TypeError("It broke"), { stack });
}

describe("what is sent", () => {
  test("an uncaught error, with where it happened", async () => {
    reportError(new TypeError("It broke"));

    await expect(sentErrors()).resolves.toHaveLength(1);
    await expect(sentValues()).resolves.toStrictEqual([
      {
        errors: [
          {
            name: "TypeError",
            message: "It broke",
            stack: expect.stringMatching(STACK_START),
            route: "/grimoires/[grimoireId]",
            pageLoadId: pageLoadId(),
            grimoireId: GRIMOIRE_ID,
            breadcrumbs: [],
          },
        ],
      },
    ]);
  });

  test("an unhandled rejection", async () => {
    reject(new RangeError("Too far"));

    await expect(sentErrors()).resolves.toMatchObject([
      { name: "RangeError", message: "Too far" },
    ]);
  });

  test("only the type of a value that isn't an error", async () => {
    reject({ [SECRET]: SECRET });
    reject(SECRET);

    await expect(sentErrors()).resolves.toMatchObject([
      { name: "NonError", message: "Thrown object" },
      { name: "NonError", message: "Thrown string" },
    ]);
  });

  test("the error that a page shows, with its digest", async () => {
    await render(
      <PageError
        error={withDigest("It broke", "1234567890@E394")}
        onRetry={vi.fn()}
      />,
    );

    await expect(sentErrors()).resolves.toMatchObject([
      { message: "It broke", digest: "1234567890@E394" },
    ]);
  });

  test("the error that the header shows", async () => {
    await render(<HeaderError error={new Error("It broke")} retry={vi.fn()} />);

    await expect(sentErrors()).resolves.toMatchObject([
      { message: "It broke" },
    ]);
  });

  test("one report when React and the window both have the same error", async () => {
    const error = new Error("It broke");
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    reportError(error);
    vi.advanceTimersByTime(MS_PER_MINUTE);
    reportShownError(error);

    await expect(sentErrors()).resolves.toHaveLength(1);
  });

  test("a request that can finish after the page closes", () => {
    reportError(new Error("It broke"));

    expect(reports()).toMatchObject([{ method: "POST", keepalive: true }]);
  });

  test("the latest steps before the error", async () => {
    history.pushState(null, "", "/timer");
    history.pushState(null, "", "/timer?theme=dark");
    server.mockImplementationOnce(() => answer(HTTP_STATUS.notFound));
    await fetch("/api/timer?user=1");
    document.body.click();
    reportError(new Error("It broke"));

    const at: unknown = expect.any(String);
    const status = HTTP_STATUS.notFound;

    await expect(sentValues()).resolves.toMatchObject([
      {
        errors: [
          {
            breadcrumbs: [
              { kind: "page", route: "/timer", at },
              { kind: "request", route: "/api/timer", status, at },
              { kind: "click", route: "/timer", at },
            ],
          },
        ],
      },
    ]);
  });

  test("at most 20 steps", async () => {
    for (let clicks = 0; clicks < 25; clicks += 1) {
      document.body.click();
    }
    reportError(new Error("It broke"));

    const [error] = await sentErrors();

    expect(error?.breadcrumbs).toHaveLength(20);
  });
});

describe("what is left out", () => {
  test("text and addresses that could belong to someone", async () => {
    await render(
      <button aria-label={SECRET} id={SECRET} title={SECRET} type="button">
        {SECRET}
      </button>,
    );
    document.title = SECRET;
    history.pushState({ [SECRET]: SECRET }, "", `/login/link?token=${SECRET}`);
    await page.getByRole("button").click();
    await fetch(`/api/zotero/callback?oauth_token=${SECRET}#${SECRET}`);
    await fetch(`https://other.invalid/${SECRET}`);
    const message = `Unexpected token in "${SECRET}" at https://site.test/${SECRET}`;
    const error = withDigest(message, `NOT_OURS;${SECRET}`);
    error.stack = `Error: ${message}\n${SECRET}\n    at ${SECRET}!\n    at run (${location.origin}/${SECRET}?q=${SECRET}:1:2)`;
    reportError(Object.assign(error, { [SECRET]: SECRET }));

    await expect(sentErrors()).resolves.toMatchObject([
      {
        message: "Unexpected token in [text] at [url]",
        stack: "at run (other:1:2)",
        route: "/login/link",
        breadcrumbs: [
          { kind: "page", route: "/login/link" },
          { kind: "click", route: "/login/link" },
          { kind: "request", route: "/api/zotero/callback" },
          { kind: "request", route: "other" },
        ],
      },
    ]);
    await expect(sentText()).resolves.not.toContain(SECRET);
  });

  test("anything sent elsewhere or kept in the browser", async () => {
    const cookies = document.cookie;
    const databases = await indexedDB.databases();
    reportError(new Error("It broke"));
    document.body.click();
    dispatchEvent(new Event("pagehide"));
    document.dispatchEvent(new Event("visibilitychange"));
    await expect(sentErrors()).resolves.toHaveLength(1);

    expect(server.mock.calls.map(([address]) => address)).toStrictEqual([
      ERRORS_PATH,
    ]);
    expect(beacon).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    expect(document.cookie).toBe(cookies);
    await expect(indexedDB.databases()).resolves.toStrictEqual(databases);
  });

  test.each([
    "    at run (chrome-extension://abc/content.js:1:2)\n    at save (https://site.test/_next/a.js:1:2)",
    "run@moz-extension://abc/content.js:1:2",
    "run@webkit-masked-url://hidden/:1:2",
  ])("an error from a browser extension: %s", (stack) => {
    reportError(withStack(stack));

    expect(reports()).toHaveLength(0);
  });

  test.each([
    "NEXT_REDIRECT;push;/login;307;",
    "NEXT_HTTP_ERROR_FALLBACK;404",
    "BAILOUT_TO_CLIENT_SIDE_RENDERING",
  ])("a signal of Next itself: %s", (digest) => {
    reject(withDigest(digest, digest));

    expect(reports()).toHaveLength(0);
  });

  test("a window notice that has no error", () => {
    dispatchEvent(new ErrorEvent("error", { message: "Script error." }));

    expect(reports()).toHaveLength(0);
  });
});

describe("limits", () => {
  test("sends a repeated problem once a minute", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    reportError(new Error("It broke"));
    reportError(new Error("It broke"));

    expect(reports()).toHaveLength(1);

    vi.advanceTimersByTime(MS_PER_MINUTE);
    reportError(new Error("It broke"));

    expect(reports()).toHaveLength(2);
  });

  test("sends at most 10 errors for each page load", () => {
    for (let index = 0; index < 30; index += 1) {
      reportError(new Error(`It broke ${index}`));
    }

    expect(reports()).toHaveLength(10);
  });

  test("keeps the requests that outlive the page small", async () => {
    // The browser refuses more than 64 KB of these at once.
    server.mockImplementation(() => Promise.race([]));
    const frame = "    at run (https://site.test/_next/a.js:1:2)\n";
    for (let index = 0; index < 10; index += 1) {
      const error = withStack(frame.repeat(500));
      error.message = `It broke ${index}`;
      reportError(error);
    }
    const kept = reports().filter(({ keepalive }) => keepalive === true);
    const bodies = await Promise.all(kept.map(readBody));

    expect(reports()).toHaveLength(10);
    expect(bodies).not.toHaveLength(0);
    expect(bodies.join("").length).toBeLessThanOrEqual(32_000);
  });

  test("does nothing when sending fails", async () => {
    server.mockImplementation(() => Promise.reject(new Error("Offline")));
    const rejected = vi.fn();
    addEventListener("unhandledrejection", rejected);
    onTestFinished(() => {
      removeEventListener("unhandledrejection", rejected);
    });
    reportError(new Error("It broke"));
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(rejected).not.toHaveBeenCalled();
    expect(reports()).toHaveLength(1);
  });
});
