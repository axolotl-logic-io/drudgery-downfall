import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import GlobalError from "@/app/global-error.tsx";
import { AppError } from "@/util/shared/app-error.ts";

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
  expect(html).toContain(t("problems.cases.database-unreachable"));
  expect(html).toContain(t("problems.retry"));
});
