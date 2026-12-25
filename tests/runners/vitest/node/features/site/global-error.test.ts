import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import GlobalError from "@/app/global-error.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { AppError, userMessage } from "@/util/shared/app-error.ts";

// Only Next's own build can load a font.
vi.mock(import("next/font/local"), () => ({
  default: () => ({ className: "", style: { fontFamily: "" }, variable: "" }),
}));

const DOCUMENT_START = /^<html/u;

test("a root layout that failed shows a whole document with the error's message", () => {
  const html = renderToStaticMarkup(
    createElement(GlobalError, {
      error: new AppError("database-unreachable"),
      retry: vi.fn(),
    }),
  );

  expect(html).toMatch(DOCUMENT_START);
  expect(html).toContain(userMessage("database-unreachable"));
  expect(html).toContain(PROBLEMS_COPY.retry);
});
