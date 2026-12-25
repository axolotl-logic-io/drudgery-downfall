import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { FormStatus } from "@/components/base/form-message.tsx";

const SAVING = "Saving your task";
const HIDDEN_WIDTH = 1;

async function statusBox(): Promise<DOMRect> {
  const live = page.getByRole("status").element();
  requireTestCondition(
    live.parentElement !== null,
    "The live region sits inside the status box",
  );
  return await boxOf(live.parentElement);
}

describe("a form status", () => {
  test("an empty status is hidden, then shows and announces a message added later", async () => {
    const screen = await render(<FormStatus>{""}</FormStatus>);
    const live = page.getByRole("status").element();

    expect((await statusBox()).width).toBeLessThanOrEqual(HIDDEN_WIDTH);

    await screen.rerender(<FormStatus>{SAVING}</FormStatus>);

    expect(page.getByRole("status").element()).toBe(live);
    await expect.element(page.getByRole("status")).toHaveTextContent(SAVING);
    expect((await statusBox()).width).toBeGreaterThan(HIDDEN_WIDTH);
  });
});
