// How a system test asks the test server for the database statements of its
// own requests. The test marks its requests with a label of its own, then
// reads what they sent. statement-counter.mts answers on the server.

const STATEMENT_LABEL_HEADER = "x-drudgery-downfall-statement-label";
// Marks a request that must read everything from the database, as a user
// does whose reads the site keeps none of.
const EMPTY_CACHE_HEADER = "x-drudgery-downfall-empty-cache";
const STATEMENT_REPORT_PATH = "/test-statements";

interface SentStatement {
  readonly text: string;
  // Whether the page sent it, rather than a Server Action or work after the
  // response. An action's re-render is the page.
  readonly isRender: boolean;
}

// One request and its statements, in the order it sent them.
interface RequestStatements {
  readonly method: string;
  readonly path: string;
  readonly isAction: boolean;
  readonly statements: readonly SentStatement[];
}

export type { RequestStatements, SentStatement };
export { EMPTY_CACHE_HEADER, STATEMENT_LABEL_HEADER, STATEMENT_REPORT_PATH };
