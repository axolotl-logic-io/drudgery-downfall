type TimeDetail = "day" | "minute";

const DAY_FORMAT: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "2-digit",
  year: "numeric",
};
const CLOCK_FORMAT: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
};
const LOCAL_DAY = new Intl.DateTimeFormat("en", DAY_FORMAT);
const LOCAL_CLOCK = new Intl.DateTimeFormat("en", CLOCK_FORMAT);
const UTC_DAY = new Intl.DateTimeFormat("en", {
  ...DAY_FORMAT,
  timeZone: "UTC",
});
const UTC_CLOCK = new Intl.DateTimeFormat("en", {
  ...CLOCK_FORMAT,
  timeZone: "UTC",
});

function formatTime(
  dateTime: Date,
  detail: TimeDetail,
  timeZone: "UTC" | undefined,
): string {
  let day = LOCAL_DAY;
  let clock = LOCAL_CLOCK;
  if (timeZone === "UTC") {
    day = UTC_DAY;
    clock = UTC_CLOCK;
  }
  const date = day.format(dateTime);
  if (detail === "day") {
    return date;
  }
  return `${date}, ${clock.format(dateTime)}`;
}

export type { TimeDetail };
export { formatTime };
