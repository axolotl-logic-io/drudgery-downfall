import { eq } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { countRequest } from "@/server/features/accounts/rate-limits.ts";
import { type Fields, selectNamed } from "@/server/shared/db/read-rows.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import {
  type ExportRefusal,
  type ExportRequest,
  exportDownload,
} from "@/server/shared/export/export-download.ts";
import type {
  ExportOwner,
  ExportSection,
} from "@/server/shared/export/export-parts.ts";
import {
  EVERYONE_FEEDBACK_NOTES,
  OWN_FEEDBACK_NOTES,
} from "@/shared/constants/feedback-export.ts";
import { exportFileName } from "@/shared/export-file-name.ts";

const EXPORT_LIMIT = { requests: 5, windowMinutes: 60 } as const;

const OWN_FIELDS: Fields = {
  id: feedback.id,
  sentAt: feedback.sentAt,
  text: feedback.text,
};
const EVERYONE_FIELDS: Fields = {
  userId: feedback.userId,
  isTestAccount: users.isTestAccount,
  ...OWN_FIELDS,
};

function feedbackSection(owner: ExportOwner): ExportSection {
  const isEveryone = owner === "everyone";
  const fields = isEveryone ? EVERYONE_FIELDS : OWN_FIELDS;
  const rows = selectNamed(fields)
    .from(feedback)
    .leftJoin(users, eq(users.id, feedback.userId))
    .where(isEveryone ? undefined : eq(feedback.userId, owner))
    .orderBy(feedback.sentAt, feedback.id)
    .getSQL();
  return { name: "feedback", fields, rows };
}

function countExport(user: UserId, now: Date): ReturnType<typeof countRequest> {
  return withAppErrors(
    "countFeedbackExport",
    () => countRequest(`feedback-export:account:${user}`, EXPORT_LIMIT, now),
    user,
  );
}

/**
 * Starts a download of the feedback, or says why it can't. The caller checks
 * that only an admin asks for everyone's.
 */
function feedbackExportResponse({
  user,
  isEveryone,
  now,
}: ExportRequest): Promise<Response | ExportRefusal> {
  const owner = isEveryone ? "everyone" : user;
  return exportDownload(user, {
    check: () => countExport(user, now),
    fileName: exportFileName("feedback", isEveryone, now),
    content: {
      operation: "exportFeedback",
      owner,
      notes: isEveryone ? EVERYONE_FEEDBACK_NOTES : OWN_FEEDBACK_NOTES,
      sections: [feedbackSection(owner)],
      now,
    },
  });
}

export { feedbackExportResponse };
