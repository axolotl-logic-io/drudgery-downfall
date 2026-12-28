import { utcDate } from "@/shared/utc-date.ts";

type ExportSubject = "analytics" | "feedback";

function exportFileName(
  subject: ExportSubject,
  isEveryone: boolean,
  now: Date,
): string {
  const date = utcDate(now);
  const whose = isEveryone ? "all-users-" : "";
  return `drudgery-downfall-${subject}-${whose}${date}.json`;
}

export type { ExportSubject };
export { exportFileName };
