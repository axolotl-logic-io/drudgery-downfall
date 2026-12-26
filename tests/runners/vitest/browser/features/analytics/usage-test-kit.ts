import { type MockInstance, vi } from "vitest";
import { ANALYTICS_PATH } from "@/constants/features/analytics/analytics.ts";
import {
  USAGE_REPORT,
  type UsageItem,
  type UsageReport,
} from "@/domain/features/analytics/usage-report.ts";

const FORM_LABELS = {
  close: "Close",
  note: "Note",
  save: "Save",
  search: "Search",
} as const;

type Requests = MockInstance<typeof fetch>;

function serverAnswers(isRecording: boolean): Requests {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() =>
      Promise.resolve(Response.json({ recording: isRecording })),
    );
}

// What is recorded while the page is hidden goes out at once.
function hidePage(): void {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
}

function sentBodies(requests: Requests): string[] {
  return requests.mock.calls.map(([address, init]) => {
    if (address !== ANALYTICS_PATH || typeof init?.body !== "string") {
      throw new Error("Something else sent a request");
    }
    return init.body;
  });
}

function sentReports(requests: Requests): UsageReport[] {
  return sentBodies(requests).map((body) =>
    USAGE_REPORT.parse(JSON.parse(body)),
  );
}

function sentItems(
  requests: Requests,
  ...kinds: readonly UsageItem["kind"][]
): UsageItem[] {
  return sentReports(requests)
    .flatMap(({ entries }) => entries.map(({ item }) => item))
    .filter(({ kind }) => kinds.includes(kind));
}

export {
  FORM_LABELS,
  hidePage,
  sentBodies,
  sentItems,
  sentReports,
  serverAnswers,
};
