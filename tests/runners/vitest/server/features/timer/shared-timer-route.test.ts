import { describe, expect, test } from "vitest";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { GET } from "@/app/api/timer/[account]/route.ts";

async function askTimer(account: string): Promise<{
  readonly status: number;
  readonly caching: string | null;
}> {
  const { status, headers } = await GET(new Request("http://localhost/api/timer/account"), {
    params: Promise.resolve({ account }),
  });
  return { status, caching: headers.get("cache-control") };
}

describe("the address of a shared timer", () => {
  test("lets no cache keep its answer, even when there is no such timer", async () => {
    await expect(askTimer((await testUser()).id)).resolves.toStrictEqual({
      status: 200,
      caching: "private, no-store",
    });
    await expect(askTimer("not-an-account")).resolves.toStrictEqual({
      status: 404,
      caching: "private, no-store",
    });
  });
});
