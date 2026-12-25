// How often an open page asks the server for the timer it shows.

import { usePathname } from "next/navigation";
import type { JSX } from "react";
import {
  beforeEach,
  describe,
  expect,
  type MockInstance,
  onTestFinished,
  test,
  vi,
} from "vitest";
import { render } from "vitest-browser-react";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { CurrentTimerProvider } from "@/components/features/timer/current-timer-provider.tsx";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { EMPTY_TIMER } from "@/constants/features/timer/timer.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";
import { PANEL_ACCOUNT, T } from "./timer-test-kit.tsx";

vi.mock(import("next/navigation"), () => import("./timer-router-test-kit.ts"));

const OTHER_ACCOUNT = sampleUserId("00000000-0000-4000-8000-000000000002");
const RUNNING: CurrentTimer = {
  revision: 1,
  history: [
    { schedule: { workMinutes: 25, breakMinutes: 5, startMs: T }, fromMs: T },
  ],
};
const ASKS_ON_SHARED_PAGE = 12;

let server: MockInstance<typeof fetch>;

function answerWith(status: number): void {
  server.mockImplementation(() =>
    Promise.resolve(new Response(null, { status })),
  );
}

beforeEach(() => {
  server = vi.spyOn(globalThis, "fetch");
  answerWith(HTTP_STATUS.serviceUnavailable);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
});

// How often the page asks each address in the next minute.
async function asksPerMinute(): Promise<Record<string, number>> {
  server.mockClear();
  await vi.advanceTimersByTimeAsync(MS_PER_MINUTE);
  const asks: Record<string, number> = {};
  for (const [address] of server.mock.calls) {
    const { pathname } = new URL(String(address));
    asks[pathname] = (asks[pathname] ?? 0) + 1;
  }
  return asks;
}

function accountTimer(
  initial: CurrentTimer,
  content?: JSX.Element,
): JSX.Element {
  return (
    <CurrentTimerProvider account={PANEL_ACCOUNT} initial={initial}>
      {content}
    </CurrentTimerProvider>
  );
}

describe("an open page", () => {
  test.for([
    { name: "a running timer", initial: RUNNING },
    { name: "no timer", initial: EMPTY_TIMER },
  ])(
    "asks for the account's timer once a minute with $name",
    async ({ initial }) => {
      await render(accountTimer(initial));

      await expect(asksPerMinute()).resolves.toStrictEqual({ "/api/timer": 1 });
    },
  );

  test("asks as the tab gets focus and comes into view", async () => {
    await render(accountTimer(RUNNING));

    globalThis.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    expect(server).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(server).toHaveBeenCalledTimes(2);
  });

  test("asks only on focus after the session ends, until the user signs in again", async () => {
    answerWith(HTTP_STATUS.unauthorized);
    await render(accountTimer(RUNNING));
    await expect(asksPerMinute()).resolves.toStrictEqual({ "/api/timer": 1 });
    await expect(asksPerMinute()).resolves.toStrictEqual({});

    answerWith(HTTP_STATUS.serviceUnavailable);
    globalThis.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);

    await expect(asksPerMinute()).resolves.toStrictEqual({ "/api/timer": 1 });
  });
});

describe("a shared timer page", () => {
  test("asks for another account's timer every five seconds, also before it starts", async () => {
    await render(
      accountTimer(
        RUNNING,
        <SharedTimer account={OTHER_ACCOUNT} initial={null} />,
      ),
    );

    await expect(asksPerMinute()).resolves.toStrictEqual({
      "/api/timer": 1,
      [`/api/timer/${OTHER_ACCOUNT}`]: ASKS_ON_SHARED_PAGE,
    });
  });

  test("asks for the account's own timer every five seconds", async () => {
    vi.mocked(usePathname).mockReturnValue(sharedTimerPath(PANEL_ACCOUNT));
    await render(
      accountTimer(
        EMPTY_TIMER,
        <SharedTimer account={PANEL_ACCOUNT} initial={null} />,
      ),
    );

    await expect(asksPerMinute()).resolves.toStrictEqual({
      "/api/timer": ASKS_ON_SHARED_PAGE,
    });
  });
});
