// The text of the error and not-found pages. Specific error messages live
// in src/util/shared/app-error.ts.
const PROBLEMS_COPY = {
  errorHeading: "Something went wrong",
  // The error page's message for a failure it doesn't recognize, under the
  // heading, which already says something went wrong.
  unknownError: "Try again in a few minutes.",
  // The error page's message when a database query fails. The page may only
  // have been reading, so it doesn't mention changes.
  queryFailed: "The database couldn’t answer. Try again.",
  retry: "Try again",
  notFoundHeading: "Not found",
  // Any page that isn't found; a missing grimoire has the
  // not-found case's own message (src/util/shared/app-error.ts).
  pageNotFound:
    "That page can’t be found. The link may be wrong, or the page may have been removed.",
} as const;

export { PROBLEMS_COPY };
