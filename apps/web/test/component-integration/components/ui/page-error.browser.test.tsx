// A page that fails while rendering reaches the browser as a bare document
// without the server-rendered appearance, and React renders <html> with the
// default theme attributes. PageError applies the saved theme
// itself, so the error page looks like every other page.

import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { PageError } from "@/client/features/site/page-error.tsx";
import { userMessage } from "@/shared/contracts/app-error.ts";

function noRetry(): void {
  // The tests never retry.
}

describe("page error", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // A component test has no route announcer, so the page's alert is the only
  // one.
  describe("the error page's message", () => {
    test("a recognised failure says what went wrong", {
      tags: ["feedback-recovery"],
    }, async () => {
      const failure = Object.assign(new Error("failed"), {
        digest: "database-unreachable",
      });
      await render(<PageError error={failure} retry={noRetry} />);

      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(userMessage("database-unreachable"));
    });
  });
});
