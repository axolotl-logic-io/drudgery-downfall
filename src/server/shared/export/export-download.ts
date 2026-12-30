import type { UserId } from "@/domain/shared/ids.ts";
import { type ExportContent, exportParts } from "@/server/shared/export/export-parts.ts";
import { startExport } from "@/server/shared/export/export-slots.ts";
import { exportStream } from "@/server/shared/export/export-stream.ts";
import { NO_STORE } from "@/shared/constants/http-headers.ts";

interface ExportRequest {
  readonly user: UserId;
  readonly isEveryone: boolean;
  readonly now: Date;
}

type ExportCheck = "allowed" | "limited" | "refused";
type ExportRefusal = "busy" | "limited" | "refused";

interface ExportDownload {
  /** Says whether this account may export now, and counts the export. */
  readonly check: () => Promise<ExportCheck>;
  readonly fileName: string;
  readonly content: ExportContent;
}

/**
 * Starts a download, or says why it can't. An export that has to wait for
 * another isn't counted.
 */
async function exportDownload(
  user: UserId,
  { check, fileName, content }: ExportDownload,
): Promise<Response | ExportRefusal> {
  const end = startExport(user);
  if (end === undefined) {
    return "busy";
  }
  let answer: ExportCheck = "refused";
  try {
    answer = await check();
  } finally {
    if (answer !== "allowed") {
      end();
    }
  }
  if (answer !== "allowed") {
    return answer;
  }
  return new Response(exportStream(exportParts(content), end), {
    headers: {
      ...NO_STORE,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Type": "application/json",
    },
  });
}

export type { ExportCheck, ExportRefusal, ExportRequest };
export { exportDownload };
