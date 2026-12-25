import type { BrowserContext, Page } from "@playwright/test";

type DocumentMark = "started" | "leaving";

declare global {
  function markPageDocument(mark: DocumentMark): Promise<void>;
}

function markDocument(): void {
  async function tellRunner(mark: DocumentMark): Promise<void> {
    try {
      await globalThis.markPageDocument(mark);
    } catch {
      // A new tab can start before Playwright attaches its binding.
    }
  }
  tellRunner("started").catch(() => undefined);
  globalThis.addEventListener("beforeunload", () => {
    tellRunner("leaving").catch(() => undefined);
  });
}

function watchForProblems(
  page: Page,
  problems: string[],
  leaving: WeakSet<Page>,
): void {
  page.on("pageerror", (error) => {
    if (!leaving.has(page)) {
      problems.push(`${page.url()} threw: ${error.stack ?? error.message}`);
    }
  });
  page.on("console", (message) => {
    if (message.type() === "error" && !leaving.has(page)) {
      const { url, lineNumber, columnNumber } = message.location();
      const problem = `${page.url()} logged: ${message.text()}\n    at ${url}:${lineNumber}:${columnNumber}`;
      problems.push(problem);
    }
  });
}

async function watchPageProblems(
  context: BrowserContext,
): Promise<readonly string[]> {
  const problems: string[] = [];
  const leaving = new WeakSet<Page>();
  await context.exposeBinding(
    "markPageDocument",
    ({ page, frame }, mark: DocumentMark): void => {
      if (frame !== page.mainFrame()) {
        return;
      }
      if (mark === "leaving") {
        leaving.add(page);
      } else {
        leaving.delete(page);
      }
    },
  );
  await context.addInitScript(markDocument);
  for (const page of context.pages()) {
    watchForProblems(page, problems, leaving);
  }
  context.on("page", (page) => {
    watchForProblems(page, problems, leaving);
  });
  return problems;
}

export { watchPageProblems };
