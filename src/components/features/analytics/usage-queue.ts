import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { pageLoadId } from "@/components/features/analytics/page-load.ts";
import { ANALYTICS_PATH } from "@/constants/features/analytics/analytics.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import {
  USAGE_AGE_MAX_MS,
  USAGE_ANSWER,
  type UsageItem,
  type UsageReport,
} from "@/domain/features/analytics/usage-report.ts";

const BATCH_DELAY_MS = 5000;
const BATCH_ENTRIES = 20;
const REQUEST_LIMIT_MS = 10_000;

interface Waiting {
  readonly item: UsageItem;
  readonly since: number;
}

let waiting: Waiting[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
// Each start has its own number, so a late answer to an earlier one is ignored.
let starts = 0;
let isOn = false;

function stopUsage(): void {
  isOn = false;
  waiting = [];
  clearTimeout(timer);
  timer = undefined;
}

// An open tab stops when the server says that analytics is off. Call this when
// someone turns it on again.
function startUsage(): void {
  starts += 1;
  isOn = true;
}

function isUsageOn(): boolean {
  return isOn;
}

async function isRefused(response: Response): Promise<boolean> {
  if (response.status === HTTP_STATUS.unauthorized) {
    return true;
  }
  if (!response.ok) {
    return false;
  }
  const answer: unknown = await response.json();
  return USAGE_ANSWER.safeParse(answer).data?.recording === false;
}

// A batch that doesn't arrive is lost. Nothing tries again.
async function post(report: UsageReport): Promise<void> {
  const startOfThis = starts;
  try {
    const response = await fetch(ANALYTICS_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
      keepalive: true,
      signal: AbortSignal.timeout(REQUEST_LIMIT_MS),
    });
    if ((await isRefused(response)) && startOfThis === starts) {
      stopUsage();
    }
  } catch {
    // Tracking stays silent.
  }
}

function sendUsage(): void {
  clearTimeout(timer);
  timer = undefined;
  const entries = waiting.map(({ item, since }) => ({
    item,
    msAgo: Math.min(Math.round(performance.now() - since), USAGE_AGE_MAX_MS),
  }));
  waiting = [];
  if (entries.length > 0) {
    reportAsyncEventFailure(post({ pageLoadId: pageLoadId(), entries }));
  }
}

function queueUsage(item: UsageItem): void {
  if (!isOn) {
    return;
  }
  waiting.push({ item, since: performance.now() });
  // A hidden page may never run another timer.
  if (
    waiting.length >= BATCH_ENTRIES ||
    document.visibilityState === "hidden"
  ) {
    sendUsage();
    return;
  }
  timer ??= setTimeout(sendUsage, BATCH_DELAY_MS);
}

export { isUsageOn, queueUsage, sendUsage, startUsage, stopUsage };
