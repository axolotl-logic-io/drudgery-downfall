// The SQL statements a write sends, for server tests that keep their number
// down.
import pg from "pg";
import { vi } from "vitest";

const TRANSACTION_EDGE = /^(?:begin|commit)\b/iu;

function textOf(query: unknown): string {
  if (typeof query === "object" && query !== null && "text" in query) {
    return String(query.text).trim();
  }
  return String(query).trim();
}

// Runs work, and answers its statements without the ones that begin and
// commit its transactions.
async function statementsOf(work: () => Promise<unknown>): Promise<string[]> {
  const query = vi.spyOn(pg.Client.prototype, "query");
  try {
    await work();
    return query.mock.calls
      .map(([first]) => textOf(first))
      .filter((text) => !TRANSACTION_EDGE.test(text));
  } finally {
    query.mockRestore();
  }
}

export { statementsOf };
