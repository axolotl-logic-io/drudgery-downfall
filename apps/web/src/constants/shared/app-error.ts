// A failure reaches the browser by its case name.
const APP_ERROR_CASES = [
  "database-unreachable",
  "database-query-failed",
  "signed-out",
  "not-found",
  "unknown",
] as const;

export { APP_ERROR_CASES };
