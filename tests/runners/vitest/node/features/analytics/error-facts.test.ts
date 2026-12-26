import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  browserErrorFacts,
  serverErrorFacts,
} from "@/server/shared/analytics/error-facts.ts";

const SECRET = "marked-secret";
const FIRST_FRAME = /^at /u;

function postgresFailure(): Error {
  return Object.assign(
    new Error(`invalid input syntax for type uuid: "${SECRET}"`),
    {
      name: "error",
      code: "22P02",
      table: "tasks",
      constraint: "tasks_pkey",
      detail: `Key (text)=(${SECRET}) already exists.`,
      hint: `Try ${SECRET}`,
      where: `unnamed portal parameter $1 = '${SECRET}'`,
    },
  );
}

const QUERY = "select $1::uuid";

describe(serverErrorFacts, () => {
  test("keeps a query without its parameters or Postgres's own details", () => {
    const facts = serverErrorFacts(
      new DrizzleQueryError(QUERY, [SECRET], postgresFailure()),
    );

    expect(JSON.stringify(facts)).not.toContain(SECRET);
    expect(facts).toMatchObject({
      name: "DrizzleQueryError",
      message: "invalid input syntax for type uuid: [text]",
      code: "22P02",
      details: {
        query: QUERY,
        table: "tasks",
        constraint: "tasks_pkey",
      },
    });
    expect(facts.stack).toMatch(FIRST_FRAME);
  });

  test("leaves out a last word that a long message's cut would split", () => {
    const link = `https://site.test/?token=${SECRET}`;
    const words = `${link} `.repeat(200);
    const { message } = serverErrorFacts(new Error(words));

    expect(message.replaceAll("[url]", "").trim()).toBe("");
    expect(message).toContain("[url]");
    expect(serverErrorFacts(new Error("?".repeat(4000))).message).toBe("");
  });

  test("recognizes a query error from another bundle's Drizzle", () => {
    const copy = Object.assign(
      new Error(`Failed query: ${QUERY}\nparams: ${SECRET}`, {
        cause: postgresFailure(),
      }),
      { query: QUERY, params: [SECRET] },
    );
    const facts = serverErrorFacts(copy);

    expect(JSON.stringify(facts)).not.toContain(SECRET);
    expect(facts.details).toMatchObject({ query: QUERY });
  });

  test("cleans every cause", () => {
    const query = new DrizzleQueryError(QUERY, [SECRET], postgresFailure());
    const facts = serverErrorFacts(
      new Error("The page failed", {
        cause: new Error(`Can't read "${SECRET}"`, { cause: query }),
      }),
    );

    expect(JSON.stringify(facts)).not.toContain(SECRET);
    expect(facts.details).toMatchObject({
      causes: [
        { name: "Error", message: "Can't read [text]" },
        { name: "DrizzleQueryError", query: QUERY },
        { name: "PostgresError", code: "22P02" },
      ],
    });
  });

  test("stops at a chain of causes that never ends", () => {
    const error = new Error("round");
    error.cause = error;

    expect(serverErrorFacts(error).details).toHaveProperty("causes.length", 4);
  });

  test("drops a query from a message that repeats it", () => {
    const facts = serverErrorFacts(
      new Error(`Gave up: Failed query: ${QUERY}\nparams: ${SECRET}`),
    );

    expect(facts.message).toBe("Gave up: Failed query");
    expect(JSON.stringify(facts)).not.toContain(SECRET);
  });

  test("keeps no text from a thrown value that isn't an error", () => {
    const facts = serverErrorFacts(SECRET);

    expect(facts.name).toBe("NotAnError");
    expect(JSON.stringify(facts)).not.toContain(SECRET);
  });

  test("reads an error whose fields aren't text", () => {
    const facts = serverErrorFacts(
      Object.assign(new Error("round"), {
        name: undefined,
        message: { text: SECRET },
        stack: { text: SECRET },
      }),
    );

    expect(JSON.stringify(facts)).not.toContain(SECRET);
  });

  test("drops characters that Postgres can't store", () => {
    const { message } = serverErrorFacts(new Error("a\0b \uD800 c"));

    expect(message).toBe("ab \uFFFD c");
  });
});

describe(browserErrorFacts, () => {
  test("cleans what the browser sent, whatever it did first", () => {
    const message = `Can't save "${SECRET}" for ${SECRET}@example.test`;
    const facts = browserErrorFacts({
      name: `Error "${SECRET}"`,
      message,
      stack: `Error: ${message}\n    at save (https://site.test/grimoires?q=${SECRET}:1:2)\n${SECRET}`,
    });

    expect(JSON.stringify(facts)).not.toContain(SECRET);
    expect(facts).toStrictEqual({
      name: "Error [text]",
      message: "Can't save [text] for [email]",
      stack: "at save (/grimoires:1:2)",
    });
  });
});
