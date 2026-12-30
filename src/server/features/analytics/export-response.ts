import { countSender } from "@/server/features/accounts/rate-limits.ts";
import { readAnalyticsSettingsNow } from "@/server/features/analytics/analytics-settings-reads.ts";
import { exportSections } from "@/server/features/analytics/export-sections.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  type ExportCheck,
  type ExportRefusal,
  type ExportRequest,
  exportDownload,
} from "@/server/shared/export/export-download.ts";
import { EVERYONE_EXPORT_NOTES, OWN_EXPORT_NOTES } from "@/shared/constants/export-file.ts";
import { exportFileName } from "@/shared/export-file-name.ts";

const LIMIT = { name: "tracking-export", requests: 5, windowMinutes: 60 } as const;

// Only the database says who is an admin. It is asked for every export.
async function checkedExport({ user, isEveryone, now }: ExportRequest): Promise<ExportCheck> {
  const answer = await withAppErrors("countExport", () => countSender(LIMIT, user, now));
  if (answer === "limited") {
    return "limited";
  }
  const isAllowed = !isEveryone || (await readAnalyticsSettingsNow(user)).isAdmin;
  return isAllowed ? "allowed" : "refused";
}

/** Starts a download of the analytics records, or says why it can't. */
function exportResponse(request: ExportRequest): Promise<Response | ExportRefusal> {
  const { user, isEveryone, now } = request;
  const owner = isEveryone ? "everyone" : user;
  return exportDownload(user, {
    check: () => checkedExport(request),
    fileName: exportFileName("analytics", isEveryone, now),
    content: {
      operation: "exportAnalytics",
      owner,
      notes: isEveryone ? EVERYONE_EXPORT_NOTES : OWN_EXPORT_NOTES,
      sections: exportSections(owner),
      now,
    },
  });
}

export { exportResponse };
