import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";

const PROBLEM = "Choose a shorter title.";
const FIELD_ERROR_ID = "title-error";
const NO_BORDER = "0px";
const BOX_BORDER = "1px";

// The width of the alert's top border, which only a boxed alert has.
function topBorderOf(): string {
  return getComputedStyle(page.getByRole("alert").element()).borderTopWidth;
}

describe("an alert's variant", () => {
  test("a boxed alert stays boxed when it has an id", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(<Alert id={FIELD_ERROR_ID}>{PROBLEM}</Alert>);

    expect(topBorderOf()).toBe(BOX_BORDER);
  });

  test("an inline alert has no box, even without an id", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(<Alert variant="inline">{PROBLEM}</Alert>);

    expect(topBorderOf()).toBe(NO_BORDER);
  });

  test("an inline alert with an id has no box", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(
      <Alert id={FIELD_ERROR_ID} variant="inline">
        {PROBLEM}
      </Alert>,
    );

    expect(topBorderOf()).toBe(NO_BORDER);
  });
});
