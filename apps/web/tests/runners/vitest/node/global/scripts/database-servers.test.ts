// The pinned-version check the local database scripts and the test setup
// make on each connection, against the Compose files' own versions, and the
// arguments db:up refuses.
import process from "node:process";
import { fileURLToPath } from "node:url";
import { describe, expect, it as test } from "vitest";
import {
  type DatabaseRole,
  localDatabase,
} from "../../../../../../scripts/db/database-names.ts";
import {
  databaseServers,
  pinnedVersionProblem,
} from "../../../../../../scripts/db/servers.ts";
import { subprocesses } from "../../../shared/subprocess-test-kit.mts";

const DATABASE_UP = fileURLToPath(
  new URL("../../../../../../scripts/db/up.ts", import.meta.url),
);

const STAND_IN_VERSION = "17.12";
const ROLES: readonly DatabaseRole[] = ["dev", "server", "playwright"];

describe("the pinned server version check", () => {
  test("refuses a test server that reports another version than its image's", () => {
    const { url } = localDatabase("server");
    const problem = pinnedVersionProblem(url, STAND_IN_VERSION);
    const testServer = databaseServers().find(
      ({ composeFile }) => composeFile === "compose.test-db.yml",
    );

    expect(problem).toContain(`127.0.0.1:${new URL(url).port}`);
    expect(problem).toContain(`PostgreSQL ${STAND_IN_VERSION}`);
    expect(problem).toContain(`runs ${testServer?.version ?? "(unknown)"}`);
    expect(problem).toContain("free the port");
  });

  test("refuses a development server of another version too", () => {
    const { url } = localDatabase("dev");

    expect(pinnedVersionProblem(url, STAND_IN_VERSION)).toContain(
      "development database server",
    );
  });

  test("accepts each Compose server at its image's version", () => {
    expect.hasAssertions();

    for (const role of ROLES) {
      const { url } = localDatabase(role);
      const port = Number(new URL(url).port);
      const server = databaseServers().find((each) => each.port === port);

      expect(server).toBeDefined();
      expect(pinnedVersionProblem(url, server?.version ?? "")).toBeUndefined();
    }
  });

  test("leaves a server on another port alone", () => {
    expect(
      pinnedVersionProblem("postgres://127.0.0.1:6543/elsewhere", "16.4"),
    ).toBeUndefined();
  });
});

test("db:up says how to run it and exits 2 when it gets an argument", async () => {
  const run = await subprocesses().run(
    process.execPath,
    [
      // The site's package has no "type", so Node warns when it loads its
      // scripts.
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      DATABASE_UP,
      "extra",
    ],
    { allowFailure: true },
  );

  expect(run.stderr).toBe("Usage: mise run //apps/web:db:up\n");
  expect(run.status).toBe(2);
});
