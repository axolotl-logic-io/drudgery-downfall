import {
  afterEach,
  beforeEach,
  describe,
  expect,
  type MockInstance,
  test,
  vi,
} from "vitest";
import { type Locator, page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { nextRenderingUpdate } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { AnalyticsSettings } from "@/client/features/analytics/settings-analytics.tsx";
import { PROGRESS_EVERY_MS } from "@/client/features/analytics/settings-export-download.ts";
import { EXPORT_ENDING } from "@/shared/constants/export-file.ts";

const WHOLE_FILE = `{\n"actions": [],\n${EXPORT_ENDING}`;
const START = new Date("2026-12-25T10:00:00Z");

let server: MockInstance<typeof fetch>;
let saved: string[];
let contents: Promise<string>[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  saved = [];
  contents = [];
  server = vi.spyOn(globalThis, "fetch");
  vi.spyOn(URL, "createObjectURL").mockImplementation((file) => {
    if (file instanceof Blob) {
      contents.push(file.text());
    }
    return "blob:export";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    function click(this: HTMLAnchorElement) {
      saved.push(this.download);
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
});

function exportButton(): Locator {
  return page.getByRole(...named("button", t("analytics.exportButton")));
}

function exportAllButton(): Locator {
  return page.getByRole(...named("button", t("analytics.exportAllButton")));
}

async function renderSettings(isAdmin = false): Promise<void> {
  await renderInSite(<AnalyticsSettings isOn={true} isAdmin={isAdmin} />);
}

describe("exporting analytics records", () => {
  test("saves a whole file with the date in its name, and says it's ready", async () => {
    server.mockResolvedValueOnce(new Response(WHOLE_FILE));
    await renderSettings();

    await expect
      .element(exportButton())
      .toHaveAccessibleDescription(t("analytics.exportHint"));

    await exportButton().click();

    await expect.element(page.getByText(t("analytics.exported"))).toBeVisible();
    expect(saved).toStrictEqual([
      "drudgery-downfall-analytics-2026-12-25.json",
    ]);
    expect(server.mock.calls.map(([path]) => path)).toStrictEqual([
      "/api/analytics/export",
    ]);

    await expect(Promise.all(contents)).resolves.toStrictEqual([WHOLE_FILE]);
  });

  test("says how much has arrived, but not for every chunk", async () => {
    const { readable, writable } = new TransformStream<Uint8Array>();
    const writer = writable.getWriter();
    server.mockResolvedValueOnce(new Response(readable));
    await renderSettings();
    await exportButton().click();
    const status = page
      .getByRole("status")
      .filter({ hasText: t("analytics.exporting") });

    await expect.element(status).toBeVisible();
    await expect
      .element(exportButton())
      .toHaveAttribute("aria-disabled", "true");

    vi.setSystemTime(START.getTime() + 2 * PROGRESS_EVERY_MS);
    await writer.write(new Uint8Array(2_540_000));
    const progress = page.getByText(
      t("analytics.exportProgress", { megabytes: 2.5 }),
    );

    await expect.element(progress).toBeVisible();

    await writer.write(new Uint8Array(1_000_000));
    await nextRenderingUpdate();

    await expect.element(progress).toBeVisible();

    await writer.write(new TextEncoder().encode(WHOLE_FILE));
    await writer.close();

    await expect.element(page.getByText(t("analytics.exported"))).toBeVisible();
    expect(saved).toHaveLength(1);
  });

  test.for([
    {
      name: "the file has no ending",
      answer: (): Response => new Response(WHOLE_FILE.slice(0, -1)),
    },
    {
      name: "the download breaks off",
      answer: (): Response =>
        new Response(
          new ReadableStream({
            start: (controller: ReadableStreamDefaultController): void => {
              controller.enqueue(new TextEncoder().encode(WHOLE_FILE));
            },
            pull: (controller: ReadableStreamDefaultController): void => {
              controller.error(new Error("Connection lost"));
            },
          }),
        ),
    },
    {
      name: "the server can't answer",
      answer: (): Response => new Response(WHOLE_FILE, { status: 500 }),
    },
  ])("saves no file and says so when $name", async ({ answer }) => {
    server.mockResolvedValueOnce(answer());
    await renderSettings();

    await exportButton().click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("analytics.exportFailed"));
    expect(saved).toStrictEqual([]);
    await expect
      .element(exportButton())
      .not.toHaveAttribute("aria-disabled", "true");
  });

  test.for([
    { status: 429, message: t("analytics.exportLimited") },
    { status: 503, message: t("analytics.exportBusy") },
  ])(
    "says why someone has to wait after a $status",
    async ({ status, message }) => {
      server.mockResolvedValueOnce(new Response(null, { status }));
      await renderSettings();

      await exportButton().click();

      await expect.element(page.getByRole("alert")).toHaveTextContent(message);
      expect(saved).toStrictEqual([]);
    },
  );

  test("offers everyone's records to admins only", async () => {
    server.mockResolvedValueOnce(new Response(WHOLE_FILE));
    await renderSettings();

    await expect.element(exportButton()).toBeVisible();
    await expect.element(exportAllButton()).not.toBeInTheDocument();
  });

  test("lets an admin save everyone's records", async () => {
    server.mockResolvedValueOnce(new Response(WHOLE_FILE));
    await renderSettings(true);

    await exportAllButton().click();

    await expect.element(page.getByText(t("analytics.exported"))).toBeVisible();
    expect(server.mock.calls.map(([path]) => path)).toStrictEqual([
      "/api/analytics/export?users=all",
    ]);
    expect(saved).toStrictEqual([
      "drudgery-downfall-analytics-all-users-2026-12-25.json",
    ]);
  });
});
