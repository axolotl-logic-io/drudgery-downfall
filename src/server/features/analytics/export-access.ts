import type { UserId } from "@/domain/shared/ids.ts";
import { readAnalyticsSettingsNow } from "@/server/features/analytics/analytics-settings-reads.ts";
import { startExport } from "@/server/features/analytics/export-slots.ts";
import { countTrackingRequest } from "@/server/features/analytics/tracking-limits.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface ExportRequest {
  readonly user: UserId;
  readonly isEveryone: boolean;
  readonly headers: Headers;
  readonly now: Date;
}

type ExportRefusal = "busy" | "limited" | "refused";

type ExportAccess =
  | { readonly kind: "allowed"; readonly end: () => void }
  | { readonly kind: ExportRefusal };

// Only the database says who is an admin. It is asked for every export.
async function checkedExport({
  user,
  isEveryone,
  headers,
  now,
}: ExportRequest): Promise<"allowed" | "limited" | "refused"> {
  const answer = await withAppErrors("countExport", () =>
    countTrackingRequest("export", user, headers, now),
  );
  if (answer === "limited") {
    return "limited";
  }
  const isAllowed =
    !isEveryone || (await readAnalyticsSettingsNow(user)).isAdmin;
  return isAllowed ? "allowed" : "refused";
}

/**
 * An export that can't start now isn't counted. After an allowed one, call
 * `end`, or this account can't export again.
 */
async function exportAccess(request: ExportRequest): Promise<ExportAccess> {
  const end = startExport(request.user);
  if (end === undefined) {
    return { kind: "busy" };
  }
  let kind: "allowed" | "limited" | "refused" = "refused";
  try {
    kind = await checkedExport(request);
  } finally {
    if (kind !== "allowed") {
      end();
    }
  }
  return kind === "allowed" ? { kind, end } : { kind };
}

export type { ExportRefusal, ExportRequest };
export { exportAccess };
