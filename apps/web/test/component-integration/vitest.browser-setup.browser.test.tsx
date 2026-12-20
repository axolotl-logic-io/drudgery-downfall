// The browser tests' setup file (vitest.browser-setup.ts), in Chromium,
// WebKit and Firefox: a test's page holds focus from its start, so a script's
// focus() and the keys after it reach the element; and scrolling a test's
// page leaves Vitest's runner page, which holds it, where it is, so nothing
// pinned to the top of the window moves above it in a later test.

import { afterEach, describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { tabForward } from "../support/stable/browser.ts";

describe("Vitest browser setup", () => {
  // The runner page too, so a regression fails this test alone rather than
  // cutting off what later files pin to the top.
  afterEach(() => {
    document.body.replaceChildren();
    window.scrollTo(0, 0);
    window.parent.document.scrollingElement?.scrollTo(0, 0);
  });

  // First in the file, while the file's page is new. In Firefox, whether a
  // focus() in a page without focus takes depends on timing (#1466).
  test("a new test page holds focus, so a script's focus() and the keys after it reach the element", async () => {
    expect(document.hasFocus()).toBe(true);

    const box = document.createElement("input");
    box.type = "checkbox";
    box.setAttribute("aria-label", "Done");
    const next = document.createElement("button");
    next.textContent = "Next";
    document.body.append(box, next);

    box.focus();

    expect(box).toHaveFocus();

    await userEvent.keyboard(" ");

    expect(box.checked).toBe(true);

    await tabForward();

    expect(next).toHaveFocus();
  });
});
