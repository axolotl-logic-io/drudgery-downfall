const NOON = 12;

// The signs are reversed: Etc/GMT-3 is 3 hours ahead of UTC.
function noonZone(): string {
  const ahead = NOON - new Date().getUTCHours();
  if (ahead > 0) {
    return `Etc/GMT-${String(ahead)}`;
  }
  if (ahead < 0) {
    return `Etc/GMT+${String(-ahead)}`;
  }
  return "Etc/GMT";
}

export { noonZone };
