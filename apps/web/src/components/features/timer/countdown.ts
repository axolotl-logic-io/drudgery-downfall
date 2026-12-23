import {
  MS_PER_SECOND,
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE,
} from "@/constants/shared/time.ts";

// Two digits, with a leading zero.
function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

// Time left as a countdown shows it: MM:SS, or HH:MM:SS from an hour. A
// part second counts as a whole one, so a period shows its full length as
// it begins and 00:01 in its last second.
function formatRemaining(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(remainingMs, 0) / MS_PER_SECOND);
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor(
    (totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE,
  );
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  if (hours > 0) {
    return `${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
  }
  return `${twoDigits(minutes)}:${twoDigits(seconds)}`;
}

export { formatRemaining };
