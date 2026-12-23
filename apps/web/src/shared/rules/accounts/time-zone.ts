import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";

// Every time zone to choose from, UTC first and the rest by name.
function timeZoneChoices(): readonly TimeZone[] {
  return [
    DEFAULT_TIME_ZONE,
    ...Intl.supportedValuesOf("timeZone").filter(
      (name) => name !== DEFAULT_TIME_ZONE,
    ),
  ];
}

function canonicalName(name: string): string {
  return new Intl.DateTimeFormat("en", { timeZone: name }).resolvedOptions()
    .timeZone;
}

// Formats in the time zone this browser or server runs in.
const HERE = new Intl.DateTimeFormat();

// The choice naming the time zone this browser or server runs in, if there
// is one. Engines differ in which of a zone's names they give, such as
// Asia/Calcutta or Asia/Kolkata, so another name of the same zone matches.
function localTimeZone(
  choices: readonly TimeZone[] = timeZoneChoices(),
): TimeZone | undefined {
  const here = HERE.resolvedOptions().timeZone;
  const canonical = canonicalName(here);
  return (
    choices.find((name) => name === here) ??
    choices.find((name) => canonicalName(name) === canonical)
  );
}

export { localTimeZone, timeZoneChoices };
