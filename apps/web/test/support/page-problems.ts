import type { BrowserContext, Page } from "@playwright/test";

// What a document tells the runner about itself.
type DocumentMark = "started" | "leaving";

declare global {
  // The binding watchPageProblems gives every page of its context.
  function markPageDocument(mark: DocumentMark): Promise<void>;
}

// Runs in the page, at the start of every document, before its own
// scripts. beforeunload comes before the browser cancels the document's
// requests.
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

// Records each error page logs to its console, with where it was logged, or
// throws uncaught, with its stack, so a failure names its source, except
// from a document the browser is leaving, whose rejected requests the user
// never sees.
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

// Returns the live record of errors from every page in the context.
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
