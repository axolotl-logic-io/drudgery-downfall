const DATE_LENGTH = 10;

/** The date of a moment in UTC, such as 2026-06-10. */
function utcDate(at: Date): string {
  return at.toISOString().slice(0, DATE_LENGTH);
}

export { utcDate };
