import { DEFAULT_TIME_ZONE } from "@/constants/features/accounts/accounts.ts";
import { RENAMED_TIME_ZONES } from "@/constants/features/accounts/time-zones.ts";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";

function currentTimeZone(name: TimeZone): TimeZone {
  return RENAMED_TIME_ZONES.get(name) ?? name;
}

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

const HERE = new Intl.DateTimeFormat();

function localTimeZone(choices: readonly TimeZone[]): TimeZone | undefined {
  const here = currentTimeZone(HERE.resolvedOptions().timeZone);
  return choices.find((name) => name === here);
}

export { currentTimeZone, localTimeZone, timeZoneChoices };
