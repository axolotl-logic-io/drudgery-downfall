// The local databases' names: one for each role, shared by every checkout.
import { describe, expect, test } from "vitest";
import {
  isLocalDatabaseName,
  localDatabase,
  scratchDatabase,
} from "../../../../scripts/db/database-names.ts";

const ROLES = ["dev", "server", "system"] as const;

describe("local database names", () => {
  test("name each role", () => {
    expect(ROLES.map((role) => localDatabase(role).name)).toStrictEqual([
      "pb_dev",
      "pb_server",
      "pb_system",
    ]);
  });

  test("put the development database on its own server and the test ones on the test server", () => {
    expect(new URL(localDatabase("dev").url).port).toBe("5434");
    expect(new URL(localDatabase("server").url).port).toBe("5433");
    expect(new URL(localDatabase("system").url).port).toBe("5433");
  });

  test("put a scratch database beside the server test database", () => {
    const scratch = scratchDatabase("signup_rollback");

    expect(scratch.name).toBe("pb_server_signup_rollback");
    expect(new URL(scratch.url).port).toBe("5433");
  });

  test("are the only names a reset may drop", () => {
    expect.hasAssertions();

    for (const role of ROLES) {
      expect(isLocalDatabaseName(localDatabase(role).name)).toBe(true);
    }

    expect(isLocalDatabaseName(scratchDatabase("signup_rollback").name)).toBe(
      true,
    );
    expect(isLocalDatabaseName("postgres")).toBe(false);
    expect(isLocalDatabaseName("pb_dev; DROP")).toBe(false);
    expect(isLocalDatabaseName(`pb_server_${"x".repeat(60)}`)).toBe(false);
  });
});
