const DATE_LENGTH = 10;

function exportFileName(isEveryone: boolean, now: Date): string {
  const date = now.toISOString().slice(0, DATE_LENGTH);
  const whose = isEveryone ? "all-users-" : "";
  return `drudgery-downfall-analytics-${whose}${date}.json`;
}

export { exportFileName };
