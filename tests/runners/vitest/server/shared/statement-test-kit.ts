// The SQL statements that server tests count or make fail.
import pg from "pg";
import { vi } from "vitest";

const TRANSACTION_EDGE = /^(?:begin|commit|set local)\b/iu;

function textOf(query: unknown): string {
  if (typeof query === "object" && query !== null && "text" in query) {
    return String(query.text).trim();
  }
  return String(query).trim();
}

// Runs work, and answers its statements without the ones that begin, limit
// and commit its transactions.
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

// Makes every statement that matches pattern fail, as when the database can't be
// reached, until restored.
function failStatements(pattern: RegExp): { readonly mockRestore: () => void } {
  const send = pg.Client.prototype.query;
  return vi
    .spyOn(pg.Client.prototype, "query")
    .mockImplementation(function query(
      this: pg.Client,
      ...args: readonly unknown[]
    ) {
      if (pattern.test(textOf(args[0]))) {
        const error = Object.assign(new Error("Connection refused"), {
          code: "ECONNREFUSED",
        });
        const done = args.at(-1);
        // The pool's own queries hear of a failure through a callback.
        if (typeof done === "function") {
          return done(error);
        }
        return Promise.reject(error);
      }
      return Reflect.apply(send, this, args);
    });
}

export { failStatements, statementsOf };
