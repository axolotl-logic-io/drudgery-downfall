const DATE_LENGTH = 10;

type ExportSubject = "analytics" | "feedback";

function exportFileName(
  subject: ExportSubject,
  isEveryone: boolean,
  now: Date,
): string {
  const date = now.toISOString().slice(0, DATE_LENGTH);
  const whose = isEveryone ? "all-users-" : "";
  return `drudgery-downfall-${subject}-${whose}${date}.json`;
}

export type { ExportSubject };
export { exportFileName };
