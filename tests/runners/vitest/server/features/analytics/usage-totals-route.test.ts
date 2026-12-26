import { describe, expect, test } from "vitest";
import {
  saveAction,
  savedTotals,
  twoAccounts,
  withOwnDatabase,
} from "#tests/runners/vitest/server/features/analytics/usage-rows-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { POST } from "@/app/api/schedules/usage-totals/route.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";

withOwnDatabase("usage_totals_route");

function schedulerRequest(type = "com.vercel.schedule.v1beta"): Request {
  return new Request("http://localhost/api/schedules/usage-totals", {
    method: "POST",
    headers: { "ce-type": type },
  });
}

function yesterday(): string {
  return new Date(Date.now() - MS_PER_DAY).toISOString();
}

describe(POST, () => {
  test("counts finished days, and answers without a body", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, yesterday());
    const response = await POST(schedulerRequest());

    expect(response.status).toBe(204);
    await expect(response.text()).resolves.toBe("");
    expect(Object.keys(await savedTotals())).not.toHaveLength(0);
  });

  test("does nothing for a request that isn't from the scheduler", async () => {
    const [ada] = await twoAccounts();
    await saveAction(ada, yesterday());
    const other = await POST(schedulerRequest("com.vercel.other"));
    const plain = await POST(
      new Request("http://localhost/api/schedules/usage-totals", {
        method: "POST",
      }),
    );

    expect([other.status, plain.status]).toStrictEqual([404, 404]);
    await expect(other.text()).resolves.toBe("");
    await expect(savedTotals()).resolves.toStrictEqual({});
  });

  test("says only that the run failed", async () => {
    spyOnErrorLog();
    const [ada] = await twoAccounts();
    await saveAction(ada, yesterday(), { count: 2_000_000_000 });
    await saveAction(ada, yesterday(), { count: 2_000_000_000 });
    const response = await POST(schedulerRequest());

    expect(response.status).toBe(500);
    await expect(response.text()).resolves.toBe("");
  });
});
