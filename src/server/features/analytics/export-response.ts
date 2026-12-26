import {
  type ExportRefusal,
  type ExportRequest,
  exportAccess,
} from "@/server/features/analytics/export-access.ts";
import { exportParts } from "@/server/features/analytics/export-parts.ts";
import { exportStream } from "@/server/features/analytics/export-stream.ts";
import { exportFileName } from "@/shared/features/analytics/export-file-name.ts";

/** Starts a download of the records, or says why it can't. */
async function exportResponse(
  request: ExportRequest,
): Promise<Response | ExportRefusal> {
  const { user, isEveryone, now } = request;
  const access = await exportAccess(request);
  if (access.kind !== "allowed") {
    return access.kind;
  }
  const parts = exportParts(isEveryone ? "everyone" : user, now);
  return new Response(exportStream(parts, access.end), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${exportFileName(isEveryone, now)}"`,
      "Content-Type": "application/json",
    },
  });
}

export { exportResponse };
