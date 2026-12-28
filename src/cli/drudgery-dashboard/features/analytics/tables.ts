import type { Cell } from "#src/cli/drudgery/base/table.ts";
import { measured } from "#src/cli/drudgery/features/analytics/health.ts";
import type { Reports } from "#src/cli/drudgery-dashboard/features/analytics/reports.ts";
import type { ErrorCount } from "#src/domain/features/analytics/reports.ts";
import type { SentFeedback } from "#src/domain/features/feedback/feedback-list.ts";

// A time such as 2026-06-09T12:00.
const MINUTES_LENGTH = 16;

/** What Enter opens from a row. */
type Details =
  | { readonly kind: "error"; readonly id: string }
  | { readonly kind: "feedback"; readonly sent: SentFeedback };

interface ReportTable {
  readonly about: string;
  readonly headings: readonly string[];
  readonly rows: readonly (readonly Cell[])[];
  readonly details?: readonly Details[];
}

function errorRow(error: ErrorCount, account: string): readonly Cell[] {
  return [
    error.isNew ? "new" : "",
    error.count,
    error.accounts,
    account,
    error.firstSeen,
    error.operation ?? "-",
    error.name,
    error.message,
  ];
}

function errorTable({ health }: Reports): ReportTable {
  const { signedInErrors, signedOutErrors } = health;
  return {
    about: "Errors while signed out can include your own testing.",
    headings: [
      "New",
      "Count",
      "Accounts",
      "Signed",
      "First seen",
      "Where",
      "Error",
      "Message",
    ],
    rows: [
      ...signedInErrors.map((error) => errorRow(error, "in")),
      ...signedOutErrors.map((error) => errorRow(error, "out")),
    ],
    details: [...signedInErrors, ...signedOutErrors].map(({ id }) => ({
      kind: "error",
      id,
    })),
  };
}

function failureTable({ health }: Reports): ReportTable {
  return {
    about: "Actions that failed, and why.",
    headings: ["Count", "Accounts", "Action", "Reason"],
    rows: health.failedActions.map(({ action, reason, count, accounts }) => [
      count,
      accounts,
      action,
      reason ?? "-",
    ]),
  };
}

function speedTable({ health }: Reports): ReportTable {
  return {
    about: "Slow pages: at least a quarter of loads took this long or longer.",
    headings: ["Measure", "Took", "Good up to", "Loads", "Page"],
    rows: health.slowPages.map(({ route, metric, value, limit, loads }) => [
      metric,
      measured(metric, value),
      measured(metric, limit),
      loads,
      route,
    ]),
  };
}

function actionTable({ totals }: Reports): ReportTable {
  return {
    about: "What people did, and how it ended.",
    headings: ["Saved", "Refused", "Failed", "Abandoned", "Accounts", "Action"],
    rows: totals.actions.map((use) => [
      use.saved,
      use.refused,
      use.failed,
      use.abandoned,
      use.accounts,
      use.action,
    ]),
  };
}

function pageTable({ totals }: Reports): ReportTable {
  return {
    about: "Pages that people opened.",
    headings: ["Views", "Accounts", "Page"],
    rows: totals.pages.map(({ route, views, accounts }) => [
      views,
      accounts,
      route,
    ]),
  };
}

function fightTable({ totals }: Reports): ReportTable {
  return {
    about: "Monsters that people fought.",
    headings: ["Fights", "Slain", "Defeated", "Fled", "Accounts", "Monster"],
    rows: totals.fights.map((fight) => [
      fight.fights,
      fight.slain,
      fight.defeated,
      fight.fled,
      fight.accounts,
      fight.monster,
    ]),
  };
}

function senderText({ userId, isTestAccount }: SentFeedback): string {
  if (userId === null) {
    return "signed out";
  }
  return isTestAccount ? "test account" : "account";
}

function feedbackTable({ feedback: list }: Reports): ReportTable {
  const { feedback, total } = list;
  return {
    about:
      total > feedback.length
        ? `The latest ${feedback.length} of ${total} that people sent.`
        : "What people sent, newest first.",
    headings: ["Sent (UTC)", "From", "Feedback"],
    rows: feedback.map((sent) => [
      sent.sentAt.slice(0, MINUTES_LENGTH).replace("T", " "),
      senderText(sent),
      sent.text,
    ]),
    details: feedback.map((sent) => ({ kind: "feedback", sent })),
  };
}

interface TableParts {
  readonly name: string;
  readonly tableOf: (reports: Reports) => ReportTable;
  readonly hasDetails?: boolean;
}

const TABLES: readonly TableParts[] = [
  { name: "Errors", tableOf: errorTable, hasDetails: true },
  { name: "Failures", tableOf: failureTable },
  { name: "Speed", tableOf: speedTable },
  { name: "Actions", tableOf: actionTable },
  { name: "Pages", tableOf: pageTable },
  { name: "Fights", tableOf: fightTable },
  { name: "Feedback", tableOf: feedbackTable, hasDetails: true },
];

export type { Details, ReportTable };
export { TABLES };
