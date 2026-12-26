const STATEMENT_LABEL_HEADER = "x-drudgery-downfall-statement-label";
const EMPTY_CACHE_HEADER = "x-drudgery-downfall-empty-cache";
const STATEMENT_REPORT_PATH = "/test-statements";

interface SentStatement {
  readonly text: string;
  readonly isRender: boolean;
  // Sent by Next's after(), so nobody waits for it.
  readonly isAfterAnswer: boolean;
}

interface RequestStatements {
  readonly method: string;
  readonly path: string;
  readonly isAction: boolean;
  readonly statements: readonly SentStatement[];
}

export type { RequestStatements, SentStatement };
export { EMPTY_CACHE_HEADER, STATEMENT_LABEL_HEADER, STATEMENT_REPORT_PATH };
