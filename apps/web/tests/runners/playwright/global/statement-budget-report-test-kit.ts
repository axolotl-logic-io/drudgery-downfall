// Reads what the test's own requests sent to the database, and says what
// went over a limit.
import type { APIRequestContext } from "@playwright/test";
import {
  EMPTY_CACHE_HEADER,
  type RequestStatements,
  type SentStatement,
  STATEMENT_LABEL_HEADER,
  STATEMENT_REPORT_PATH,
} from "../../../../scripts/test-env/statement-report.mts";
import { requireTestCondition } from "../../../shared/condition-test-kit.ts";

async function labelledRequests(
  request: APIRequestContext,
  label: string,
): Promise<readonly RequestStatements[]> {
  const response = await request.get(STATEMENT_REPORT_PATH, {
    headers: { [STATEMENT_LABEL_HEADER]: label },
  });
  const requests: readonly RequestStatements[] = await response.json();
  return requests;
}

interface PageLoad {
  readonly status: number;
  readonly statements: readonly SentStatement[];
}

// Loads one page as if the site kept no reads. A redirect is the answer, not
// a second page.
async function loadWithEmptyCache(
  request: APIRequestContext,
  path: string,
): Promise<PageLoad> {
  const label = crypto.randomUUID();
  const response = await request.get(path, {
    headers: { [STATEMENT_LABEL_HEADER]: label, [EMPTY_CACHE_HEADER]: "1" },
    maxRedirects: 0,
  });
  await response.body();
  const [load, ...others] = await labelledRequests(request, label);
  requireTestCondition(
    load !== undefined && others.length === 0,
    `${path} was not counted as one request`,
  );
  return { status: response.status(), statements: load.statements };
}

// What to print when a count is wrong: each statement on one line, in the
// order sent.
function describeStatements(
  name: string,
  limit: number,
  statements: readonly SentStatement[],
): string {
  const lines = statements.map(
    ({ text }, index) =>
      `${index + 1}. ${text.replaceAll(/\s+/gu, " ").trim()}`,
  );
  return [
    `${name} may send ${limit} statements and sent ${statements.length}:`,
    ...lines,
  ].join("\n");
}

export type { PageLoad };
export { describeStatements, labelledRequests, loadWithEmptyCache };
