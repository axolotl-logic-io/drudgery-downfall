import type { Page } from "@playwright/test";

type EntryKind = "blocking" | "event" | "first-paint" | "input" | "largest-paint" | "shift";

/** Times count from the Unix epoch, so they compare across two documents. */
interface RecordedEntry {
  readonly kind: EntryKind;
  readonly at: number;
  /** A shift's score, or milliseconds for the other kinds. */
  readonly value: number;
  /** How long an event waited for the page to handle it. */
  readonly delay?: number;
}

interface Recorder {
  readonly entries: RecordedEntry[];
  /** What `main` held at the first paint. */
  painted: readonly Element[];
  /** When the page last added, removed, opened or hid something. */
  changedAt: number;
  /** When the page last changed, painted its largest part or ran a long task. */
  busyAt: number;
}

interface Recording {
  readonly entries: readonly RecordedEntry[];
  readonly changedAt: number;
  readonly timeOrigin: number;
  readonly firstByteAt: number;
  readonly elements: number;
  /** How many elements of the first paint the page has thrown away. */
  readonly rebuilt: number;
}

declare global {
  var webVitalsRecorder: Recorder | undefined;
}

const QUIET_MS = 1000;
const QUIET_LIMIT_MS = 20_000;

// Playwright runs this in the page, so it can use nothing from outside itself.
function recordPage(): void {
  interface LayoutShift extends PerformanceEntry {
    readonly value: number;
    readonly hadRecentInput: boolean;
  }
  interface Interaction extends PerformanceEventTiming {
    readonly interactionId: number;
  }
  function isInteraction(entry: PerformanceEntry): entry is Interaction {
    return "interactionId" in entry && entry.interactionId !== 0;
  }
  function isShift(entry: PerformanceEntry): entry is LayoutShift {
    return entry.entryType === "layout-shift";
  }
  if (globalThis.top !== globalThis.self) {
    return;
  }
  const kept = "web-vitals-entries";
  const longTaskMs = 50;
  const { timeOrigin } = performance;
  const recorder: Recorder = {
    // What the last document recorded, when a link or form loads a new one.
    entries: JSON.parse(sessionStorage.getItem(kept) ?? "[]"),
    painted: [],
    changedAt: 0,
    busyAt: timeOrigin,
  };
  globalThis.webVitalsRecorder = recorder;

  function add(kind: EntryKind, entry: PerformanceEntry, value: number, delay?: number): void {
    const at = timeOrigin + entry.startTime;
    recorder.entries.push({ kind, at, value, ...(delay !== undefined && { delay }) });
  }
  function read(entry: PerformanceEntry): void {
    if (entry.name === "first-contentful-paint") {
      recorder.painted = [...document.querySelectorAll("main *")];
      add("first-paint", entry, entry.startTime);
    } else if (entry.entryType === "largest-contentful-paint") {
      recorder.busyAt = timeOrigin + performance.now();
      add("largest-paint", entry, entry.startTime);
    } else if (entry.entryType === "longtask") {
      recorder.busyAt = timeOrigin + performance.now();
      add("blocking", entry, entry.duration - longTaskMs);
    } else if (isShift(entry)) {
      if (!entry.hadRecentInput) {
        add("shift", entry, entry.value);
      }
    } else if (isInteraction(entry)) {
      add("event", entry, entry.duration, entry.processingStart - entry.startTime);
    }
  }
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      read(entry);
    }
  });
  for (const type of ["paint", "largest-contentful-paint", "longtask", "layout-shift"]) {
    observer.observe({ type, buffered: true });
  }
  // The browser reports no event that is faster than this.
  const events = { type: "event", buffered: true, durationThreshold: 16 };
  observer.observe(events);

  new MutationObserver(() => {
    recorder.changedAt = timeOrigin + performance.now();
    recorder.busyAt = recorder.changedAt;
  }).observe(document, {
    childList: true,
    subtree: true,
    attributeFilter: ["open", "hidden", "aria-expanded", "data-open"],
  });

  function recordInput(event: Event): void {
    recorder.entries.push({ kind: "input", at: timeOrigin + event.timeStamp, value: 0 });
  }
  addEventListener("pointerdown", recordInput, { capture: true });
  addEventListener("keydown", recordInput, { capture: true });
  addEventListener("pagehide", () => {
    for (const entry of observer.takeRecords()) {
      read(entry);
    }
    sessionStorage.setItem(kept, JSON.stringify(recorder.entries));
  });
}

/** Waits until the page has stopped changing, or has used up its time. */
async function whenQuiet(page: Page): Promise<void> {
  await page.evaluate(
    async ({ quiet, limit }) => {
      const pause = 50;
      const deadline = performance.now() + limit;
      function isBusy(): boolean {
        const busyAt = (globalThis.webVitalsRecorder?.busyAt ?? 0) - performance.timeOrigin;
        return performance.now() - busyAt < quiet;
      }
      while (isBusy() && performance.now() < deadline) {
        await new Promise((resolve) => {
          setTimeout(resolve, pause);
        });
      }
    },
    { quiet: QUIET_MS, limit: QUIET_LIMIT_MS },
  );
}

async function readRecording(page: Page): Promise<Recording> {
  return await page.evaluate(() => {
    const recorder = globalThis.webVitalsRecorder;
    if (recorder === undefined) {
      throw new Error("The page has no recorder");
    }
    const [navigation] = performance
      .getEntriesByType("navigation")
      .filter((entry) => entry instanceof PerformanceNavigationTiming);
    return {
      entries: recorder.entries,
      changedAt: recorder.changedAt,
      timeOrigin: performance.timeOrigin,
      firstByteAt: navigation?.responseStart ?? 0,
      elements: document.querySelectorAll("*").length,
      rebuilt: recorder.painted.filter((element) => !element.isConnected).length,
    };
  });
}

/** Adds up the entries of one kind. */
function totalOf(entries: readonly RecordedEntry[], kind: EntryKind, since = 0): number {
  return entries
    .filter((entry) => entry.kind === kind && entry.at >= since)
    .reduce((sum, { value }) => sum + value, 0);
}

export type { RecordedEntry };
export { readRecording, recordPage, totalOf, whenQuiet };
