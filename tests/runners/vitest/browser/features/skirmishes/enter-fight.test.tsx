import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { CORRESPONDENCE_VIEW, MINOTAUR } from "#storybook/shared/skirmishes.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  boxOf,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  findSkirmishAction,
  joinSkirmishAction,
  startSkirmishAction,
} from "@/actions/features/skirmishes/skirmish-actions.ts";
import { FindSkirmish } from "@/web/features/skirmishes/find-skirmish.tsx";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";
import { StartSkirmish } from "@/web/features/skirmishes/start-skirmish.tsx";

const DROPPED = new TypeError("Failed to fetch");
const JOIN: JSX.Element = inPageFrame(
  <JoinSkirmish entry={{ kind: "signed-in", needsHealing: false }} initial={CORRESPONDENCE_VIEW} />,
);
const START: JSX.Element = inPageFrame(
  <StartSkirmish
    mode="correspondence"
    monster={MINOTAUR}
    view={{ obstacle: undefined, work: { recurring: 3, oneOff: 5, words: 420 } }}
  />,
);

const alert = page.getByRole("alert");

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function formParts(submit: Locator): number | undefined {
  return submit.element().closest("form")?.childElementCount;
}

describe.for([PHONE_VIEWPORT, LAPTOP_VIEWPORT])("at $width pixels wide", (viewport) => {
  beforeEach(async () => {
    vi.mocked(joinSkirmishAction).mockRejectedValue(DROPPED);
    vi.mocked(startSkirmishAction).mockRejectedValue(DROPPED);
    await setViewport(viewport);
  });

  test.for([
    { enters: "join", ui: JOIN, submit: t("skirmish.join"), failed: t("skirmish.joinFailed") },
    { enters: "start", ui: START, submit: t("skirmish.start"), failed: t("skirmish.startFailed") },
  ])("a failed $enters is a notification that moves nothing", async ({ ui, submit, failed }) => {
    await renderInSite(ui);
    const send = button(submit);
    await send.click({ trial: true });
    const before = await boxOf(send);
    const parts = formParts(send);
    await send.click();

    await expect.element(alert).toHaveTextContent(failed);
    await expect(boxOf(send)).resolves.toStrictEqual(before);
    expect(formParts(send)).toBe(parts);
    await expect.element(send).toHaveFocus();
  });
});

test("the same failure is announced again, and shows again after it was closed", async () => {
  vi.mocked(joinSkirmishAction).mockRejectedValue(DROPPED);
  await renderInSite(JOIN);
  const join = button(t("skirmish.join"));
  await join.click();
  await expect.element(alert).toHaveTextContent(t("skirmish.joinFailed"));
  const announced: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        announced.push(node.textContent ?? "");
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  await join.click();

  await expect.poll(() => announced.join(" ")).toContain(t("skirmish.joinFailed"));
  observer.disconnect();

  await button(t("site.closeNotification")).click();

  await expect.element(alert).not.toBeInTheDocument();

  await join.click();

  await expect.element(alert).toHaveTextContent(t("skirmish.joinFailed"));
});

describe("finding a fight by its code", () => {
  const code = page.getByRole(...named("textbox", t("skirmish.codeLabel")));
  const find = button(t("skirmish.find"));

  test("a missing code is explained at the field", async () => {
    await renderInSite(<FindSkirmish />);
    await find.click();

    await expect
      .element(code)
      .toHaveAccessibleDescription(expect.stringContaining(t("skirmish.codeMissing")));
    expect(findSkirmishAction).not.toHaveBeenCalled();
  });

  test("a code that fits no fight is explained at the field", async () => {
    vi.mocked(findSkirmishAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("skirmish.refused.missing"),
      field: "code",
    });
    await renderInSite(<FindSkirmish />);
    await code.fill("7KQ4MX");
    await find.click();

    await expect
      .element(code)
      .toHaveAccessibleDescription(expect.stringContaining(t("skirmish.refused.missing")));
  });

  test("a search that got no answer is a notification, and says nothing about the code", async () => {
    vi.mocked(findSkirmishAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<FindSkirmish />);
    await code.fill("7KQ4MX");
    await find.click();

    await expect.element(alert).toHaveTextContent(t("skirmish.findFailed"));
    await expect.element(code).toHaveAccessibleDescription(t("skirmish.joinWithCodeHint"));
  });
});
