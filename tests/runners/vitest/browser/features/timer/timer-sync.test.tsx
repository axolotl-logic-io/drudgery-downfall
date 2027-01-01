import type { JSX } from "react";
import { beforeEach, describe, expect, type MockInstance, onTestFinished, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { readSprintWordsAction } from "@/actions/features/timer/sprint-action.ts";
import type {
  CurrentTimer,
  FightTimer,
  SharedSchedule,
} from "@/domain/features/timer/current-timer.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { EMPTY_TIMER } from "@/shared/constants/timer.ts";
import { CurrentTimerProvider } from "@/web/features/timer/current-timer-provider.tsx";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { SharedTimer } from "@/web/features/timer/shared-timer.tsx";
import { SHARED_SYNC_INTERVAL_MS } from "@/web/features/timer/use-timer-sync.ts";
import { countdown, PANEL_ACCOUNT, T } from "./timer-test-kit.tsx";

const OTHER_ACCOUNT = sampleUserId("00000000-0000-4000-8000-000000000002");
const SCHEDULE = { workMinutes: 25, breakMinutes: 5, startMs: T };
const RUNNING: CurrentTimer = {
  revision: 1,
  history: [{ schedule: SCHEDULE, fromMs: T }],
};
const WAITING: SharedSchedule = { revision: 0, schedule: null };
const SHARED: SharedSchedule = { revision: 1, schedule: SCHEDULE };
const OWN_PATH = "/api/timer";
const OTHER_PATH = `/api/timer/${OTHER_ACCOUNT}`;
const PANEL_PATH = `/api/timer/${PANEL_ACCOUNT}`;

let server: MockInstance<typeof fetch>;

function answerWith(status: number): void {
  server.mockImplementation(() => Promise.resolve(new Response(null, { status })));
}

beforeEach(() => {
  server = vi.spyOn(globalThis, "fetch");
  answerWith(HTTP_STATUS.serviceUnavailable);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
});

function answerPaths(answers: Readonly<Record<string, unknown>>): void {
  server.mockImplementation((address) => {
    const { pathname } = new URL(String(address));
    const response = new Response();
    // Reading a real body takes real time, which the fake clock runs past.
    vi.spyOn(response, "json").mockResolvedValue(answers[pathname]);
    return Promise.resolve(response);
  });
}

function asks(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [address] of server.mock.calls) {
    const { pathname } = new URL(String(address));
    counts[pathname] = (counts[pathname] ?? 0) + 1;
  }
  return counts;
}

async function asksPerMinute(): Promise<Record<string, number>> {
  server.mockClear();
  await vi.advanceTimersByTimeAsync(MS_PER_MINUTE);
  return asks();
}

async function asksOn(target: EventTarget, type: string): Promise<unknown> {
  server.mockClear();
  target.dispatchEvent(new Event(type));
  await vi.advanceTimersByTimeAsync(0);
  return asks();
}

function accountTimer(
  initial: CurrentTimer,
  content?: JSX.Element,
  fight?: FightTimer,
): JSX.Element {
  return (
    <CurrentTimerProvider account={PANEL_ACCOUNT} initial={initial} fight={fight}>
      {content}
    </CurrentTimerProvider>
  );
}

const RETURNS = [
  { when: "gets focus", target: globalThis, type: "focus" },
  { when: "comes into view", target: document, type: "visibilitychange" },
  { when: "is online again", target: globalThis, type: "online" },
];

describe.for([
  { place: "a signed-in page", content: undefined },
  {
    place: "the account's own shared timer page",
    content: <SharedTimer account={PANEL_ACCOUNT} initial={WAITING} />,
  },
])("$place", ({ content }) => {
  test("asks for no timer while it stays open", async () => {
    await render(accountTimer(RUNNING, content));

    expect(asks()).toStrictEqual({});
    await expect(asksPerMinute()).resolves.toStrictEqual({});
  });

  test.for(RETURNS)("asks for only the shared timer as it $when", async ({ target, type }) => {
    answerPaths({ [PANEL_PATH]: SHARED });
    await render(accountTimer(RUNNING, content));

    await expect(asksOn(target, type)).resolves.toStrictEqual({
      [PANEL_PATH]: 1,
    });
  });
});

describe("a change on another device", () => {
  test("makes the page ask for the account's timer, until it has it", async () => {
    answerPaths({ [PANEL_PATH]: SHARED });
    await render(
      accountTimer(EMPTY_TIMER, <SharedTimer account={PANEL_ACCOUNT} initial={WAITING} />),
    );
    const both = { [PANEL_PATH]: 1, [OWN_PATH]: 1 };
    await expect(asksOn(globalThis, "focus")).resolves.toStrictEqual(both);

    answerPaths({
      [PANEL_PATH]: SHARED,
      [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING },
    });
    await expect(asksOn(globalThis, "focus")).resolves.toStrictEqual(both);
    await expect.element(countdown()).toBeVisible();

    await expect(asksOn(globalThis, "focus")).resolves.toStrictEqual({
      [PANEL_PATH]: 1,
    });
  });
});

describe("a live fight", () => {
  const FIGHT: FightTimer = { schedule: SCHEDULE, readAt: T };
  const WON: FightTimer = { schedule: null, readAt: T + 1 };

  function startButton(): Locator {
    return page.getByRole(...named("button", t("timer.startAgain")));
  }

  test("makes the page ask for the account's own timer every 30 seconds, until the fight ends", async () => {
    vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
    answerPaths({ [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING, fight: FIGHT } });
    await render(accountTimer(RUNNING, <PanelTimer />, FIGHT));
    await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();
    await expect(asksPerMinute()).resolves.toStrictEqual({ [OWN_PATH]: 2 });
    await expect.element(startButton()).not.toBeInTheDocument();

    answerPaths({ [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING, fight: WON } });
    await asksPerMinute();
    await expect.element(startButton()).toBeVisible();

    await expect(asksPerMinute()).resolves.toStrictEqual({});
  });

  test("that starts makes the page ask after 30 seconds, and not at once", async () => {
    answerPaths({ [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING, fight: FIGHT } });
    const { rerender } = await render(accountTimer(RUNNING, <PanelTimer />));
    await rerender(accountTimer(RUNNING, <PanelTimer />, FIGHT));
    await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();
    await vi.advanceTimersByTimeAsync(SHARED_SYNC_INTERVAL_MS - 1);

    expect(asks()).toStrictEqual({});

    await vi.advanceTimersByTimeAsync(1);

    expect(asks()).toStrictEqual({ [OWN_PATH]: 1 });
  });

  test.for(RETURNS)(
    "makes the page ask for the account's own timer as it $when",
    async ({ target, type }) => {
      answerPaths({ [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING, fight: FIGHT } });
      await render(accountTimer(RUNNING, <PanelTimer />, FIGHT));
      await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();

      await expect(asksOn(target, type)).resolves.toMatchObject({ [OWN_PATH]: 1 });
    },
  );

  test("that one tab finds over is over in the other tabs at once", async () => {
    vi.mocked(readSprintWordsAction).mockResolvedValue(undefined);
    const { rerender } = await render(
      <>
        {accountTimer(RUNNING, <PanelTimer />, FIGHT)}
        {accountTimer(RUNNING, undefined, FIGHT)}
      </>,
    );
    await expect.element(page.getByText(t("timer.followsFight"))).toBeVisible();

    await rerender(
      <>
        {accountTimer(RUNNING, <PanelTimer />, FIGHT)}
        {accountTimer(RUNNING, undefined, WON)}
      </>,
    );

    await expect.element(startButton()).toBeVisible();
  });
});

describe("the account's own timer in OBS", () => {
  test("asks for the shared timer every 30 seconds, and follows a change", async () => {
    answerPaths({ [PANEL_PATH]: WAITING });
    await render(
      accountTimer(
        EMPTY_TIMER,
        <SharedTimer account={PANEL_ACCOUNT} initial={WAITING} focus={true} />,
      ),
    );
    expect(asks()).toStrictEqual({ [PANEL_PATH]: 1 });
    await expect(asksPerMinute()).resolves.toStrictEqual({ [PANEL_PATH]: 2 });

    answerPaths({
      [PANEL_PATH]: SHARED,
      [OWN_PATH]: { account: PANEL_ACCOUNT, timer: RUNNING },
    });
    await asksPerMinute();
    await expect.element(countdown()).toBeVisible();

    await expect(asksPerMinute()).resolves.toStrictEqual({ [PANEL_PATH]: 2 });
  });
});

describe("a shared timer page", () => {
  test("asks as it opens and every 30 seconds, also before the timer starts", async () => {
    await render(<SharedTimer account={OTHER_ACCOUNT} initial={WAITING} />);

    expect(asks()).toStrictEqual({ [OTHER_PATH]: 1 });
    await expect(asksPerMinute()).resolves.toStrictEqual({ [OTHER_PATH]: 2 });
  });

  test.for(RETURNS)("asks as it $when", async ({ target, type }) => {
    await render(<SharedTimer account={OTHER_ACCOUNT} initial={WAITING} />);
    await vi.advanceTimersByTimeAsync(0);

    await expect(asksOn(target, type)).resolves.toStrictEqual({
      [OTHER_PATH]: 1,
    });
  });

  test("keeps the newest timer when an older answer arrives later", async () => {
    answerPaths({ [OTHER_PATH]: { revision: 2, schedule: SCHEDULE } });
    await render(<SharedTimer account={OTHER_ACCOUNT} initial={WAITING} />);
    await expect.element(countdown()).toBeVisible();

    answerPaths({ [OTHER_PATH]: { revision: 1, schedule: null } });
    await asksPerMinute();
    await expect.element(countdown()).toBeVisible();

    answerPaths({ [OTHER_PATH]: { revision: 3, schedule: null } });
    await asksPerMinute();
    await expect.element(page.getByText(t("timer.sharedWaiting"))).toBeVisible();
  });
});
