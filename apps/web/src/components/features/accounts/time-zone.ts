import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import { RENAMED_TIME_ZONES } from "@/constants/features/accounts/time-zones.ts";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";

// Engines and saved accounts differ in which of a zone's names they hold, such
// as Asia/Calcutta or Asia/Kolkata, so the choices and every name matched to
// them go through here.
function currentTimeZone(name: TimeZone): TimeZone {
  return RENAMED_TIME_ZONES.get(name) ?? name;
}

// Every time zone to choose from by its current name, UTC first and the rest
// by name.
function timeZoneChoices(): readonly TimeZone[] {
  const names = new Set(
    Intl.supportedValuesOf("timeZone").map(currentTimeZone),
  );
  names.delete(DEFAULT_TIME_ZONE);
  return [
    DEFAULT_TIME_ZONE,
    ...[...names].toSorted((one, other) => one.localeCompare(other, "en")),
  ];
}

// Formats in the time zone this browser or server runs in.
const HERE = new Intl.DateTimeFormat();

// The choice naming the time zone this browser or server runs in, if there
// is one.
function localTimeZone(choices: readonly TimeZone[]): TimeZone | undefined {
  const here = currentTimeZone(HERE.resolvedOptions().timeZone);
  return choices.find((name) => name === here);
}

export { currentTimeZone, localTimeZone, timeZoneChoices };
