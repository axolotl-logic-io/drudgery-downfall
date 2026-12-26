import { z } from "zod";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { pageLoadId } from "@/components/features/analytics/page-load.ts";
import {
  isUsageOn,
  queueUsage,
} from "@/components/features/analytics/usage-queue.ts";
import {
  USAGE_ITEM,
  type UsageItem,
} from "@/domain/features/analytics/usage-report.ts";

// The package adds the page's title and address to each call, and a link can
// make it call track() itself through "an_event" in its query string. So the
// plugin takes only what recordUsage() marked with this load's ID.
const PAYLOAD = z.object({
  properties: z.object({
    usage: z.object({ mark: z.string(), item: USAGE_ITEM }),
  }),
});

function takeUsage({ payload }: { readonly payload: unknown }): void {
  const { data } = PAYLOAD.safeParse(payload);
  if (data !== undefined && data.properties.usage.mark === pageLoadId()) {
    queueUsage(data.properties.usage.item);
  }
}

interface MemoryStorage {
  readonly getItem: (key: string) => unknown;
  readonly setItem: (key: string, value: unknown) => void;
  readonly removeItem: (key: string) => void;
}

// The package keeps a visitor ID in the browser unless it gets other storage.
function memoryStorage(): MemoryStorage {
  const kept = new Map<string, unknown>();
  return {
    getItem: (key: string): unknown => kept.get(key),
    setItem: (key: string, value: unknown): void => {
      kept.set(key, value);
    },
    removeItem: (key: string): void => {
      kept.delete(key);
    },
  };
}

type AnalyticsPackage = typeof import("analytics");
type Recorder = ReturnType<AnalyticsPackage["Analytics"]>;

// The package reads "storage", but its types leave it out.
type Config = Parameters<AnalyticsPackage["Analytics"]>[0] & {
  readonly storage: MemoryStorage;
};

async function newRecorder(): Promise<Recorder> {
  const { Analytics } = await import("analytics");
  const config: Config = {
    app: "drudgery-downfall",
    plugins: [{ name: "own-endpoint", page: takeUsage, track: takeUsage }],
    storage: memoryStorage(),
  };
  return Analytics(config);
}

let recorder: Promise<Recorder> | undefined;

// The package holds calls while the browser is offline and sends them later
// with the wrong time, so this drops them.
async function record(item: UsageItem): Promise<void> {
  if (!(isUsageOn() && navigator.onLine)) {
    return;
  }
  try {
    recorder ??= newRecorder();
    const { page, track } = await recorder;
    const properties = { usage: { mark: pageLoadId(), item } };
    await (item.kind === "view"
      ? page(properties)
      : track(item.kind, properties));
  } catch {
    // Tracking stays silent.
  }
}

function recordUsage(item: UsageItem): void {
  reportAsyncEventFailure(record(item));
}

export { recordUsage };
