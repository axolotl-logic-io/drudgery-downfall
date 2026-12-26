import { usePathname } from "next/navigation";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { ClosingForm } from "#tests/runners/vitest/browser/features/analytics/closing-form-test-kit.tsx";
import {
  FORM_LABELS,
  hidePage,
  sentBodies,
  sentItems,
  serverAnswers,
} from "#tests/runners/vitest/browser/features/analytics/usage-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { UsageTracking } from "@/components/features/analytics/usage-tracking.tsx";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";

const SECRET = "Feed the fox";

vi.mock(import("next/web-vitals"), () => ({ useReportWebVitals: vi.fn() }));

const note = page.getByRole("textbox", { name: FORM_LABELS.note, exact: true });
const search = page.getByRole("searchbox", {
  name: FORM_LABELS.search,
  exact: true,
});
const save = page.getByRole("button", { name: FORM_LABELS.save, exact: true });
const close = page.getByRole("button", {
  name: FORM_LABELS.close,
  exact: true,
});

describe("leaving a form", () => {
  test("counts typed text that nobody saved, without the text", async () => {
    const requests = serverAnswers(true);
    hidePage();
    await renderInSite(<ClosingForm />);
    await note.fill(SECRET);
    await close.click();

    await expect
      .poll(() => sentItems(requests, "action"))
      .toStrictEqual([{ kind: "action", action: "form.abandon" }]);

    expect(sentBodies(requests).join("")).not.toContain(SECRET);
  });

  test("names the grimoire that the form was in, for a page that Next hides", async () => {
    const address = location.href;
    onTestFinished(() => {
      history.replaceState(history.state, "", address);
    });
    const requests = serverAnswers(true);
    hidePage();
    history.replaceState(history.state, "", `/grimoires/${FOX_GRIMOIRE.id}`);
    const screen = await renderInSite(<ClosingForm staysMounted={true} />);
    await note.fill(SECRET);
    await close.click();
    vi.mocked(usePathname).mockReturnValue("/settings");
    await screen.rerender(<ClosingForm staysMounted={true} />);

    await expect
      .poll(() => sentItems(requests, "action"))
      .toStrictEqual([
        {
          kind: "action",
          action: "form.abandon",
          grimoireId: FOX_GRIMOIRE.id,
        },
      ]);
  });

  test("counts a form that was open when the page went away, once", async () => {
    const requests = serverAnswers(true);
    hidePage();
    await renderInSite(<ClosingForm />);
    await note.fill(SECRET);
    globalThis.dispatchEvent(new PageTransitionEvent("pagehide"));
    await close.click();

    await expect
      .poll(() => sentItems(requests, "action"))
      .toStrictEqual([{ kind: "action", action: "form.abandon" }]);
  });

  test.for([
    [
      "saved text",
      async (): Promise<void> => {
        await note.fill(SECRET);
        await save.click();
      },
    ],
    [
      "emptied text",
      async (): Promise<void> => {
        await note.fill(SECRET);
        await note.clear();
      },
    ],
    [
      "a search",
      async (): Promise<void> => {
        await search.fill(SECRET);
      },
    ],
  ] as const)("doesn't count %s", async ([, act]) => {
    const requests = serverAnswers(true);
    hidePage();
    const screen = await renderInSite(<ClosingForm />);
    await act();
    await close.click();
    // The next view goes out after anything that the form sent.
    vi.mocked(usePathname).mockReturnValue("/settings");
    await screen.rerender(<ClosingForm />);

    await expect
      .poll(() => sentItems(requests, "view", "action"))
      .toStrictEqual([
        { kind: "view", route: "/" },
        { kind: "view", route: "/settings" },
      ]);
  });
});

test("tells quick add from other forms", async () => {
  const requests = serverAnswers(true);
  hidePage();
  const add = (
    <QuickAdd
      loadAction={vi.fn().mockResolvedValue({
        kind: "saved",
        grimoires: [
          {
            id: FOX_GRIMOIRE.id,
            name: FOX_GRIMOIRE.name,
            sharing: FOX_GRIMOIRE.sharing,
            passages: [
              {
                id: PASSAGE_ID.parse("6b778253-0b8a-4c2f-9072-3768bccb3e56"),
                name: "Plans",
                type: "task",
              },
            ],
          },
        ],
      })}
      saveAction={vi.fn()}
    />
  );
  await renderInSite(
    <>
      <UsageTracking />
      <PageHeader
        panel={
          <SitePanel links={<SiteLinks signedIn={true} quickAdd={add} />} />
        }
      />
    </>,
  );
  await quickAdd.open();
  await quickAdd.text().fill(SECRET);
  await quickAdd.closeButton().click();

  await expect
    .poll(() => sentItems(requests, "action"))
    .toStrictEqual([{ kind: "action", action: "quick-add.abandon" }]);

  expect(sentBodies(requests).join("")).not.toContain(SECRET);
});
