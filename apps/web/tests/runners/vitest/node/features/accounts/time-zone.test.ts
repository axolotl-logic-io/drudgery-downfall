import { afterEach, describe, expect, test, vi } from "vitest";
import {
  currentTimeZone,
  localTimeZone,
  timeZoneChoices,
} from "@/components/features/accounts/time-zone.ts";
import { RENAMED_TIME_ZONES } from "@/constants/features/accounts/time-zones.ts";
import { TIME_ZONE } from "@/domain/features/accounts/time-zone.ts";

const WINTER = new Date("2026-01-15T12:00:00Z");
const SUMMER = new Date("2026-07-15T12:00:00Z");

function clock(timeZone: string): readonly string[] {
  const format = new Intl.DateTimeFormat("en", {
    timeZone,
    dateStyle: "short",
    timeStyle: "short",
  });
  return [format.format(WINTER), format.format(SUMMER)];
}

describe("the time zones to choose from", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("are zones this engine can use, each once, UTC first", () => {
    const choices = timeZoneChoices();

    expect(
      choices.filter((name) => !TIME_ZONE.safeParse(name).success),
    ).toStrictEqual([]);
    expect(new Set(choices).size).toBe(choices.length);
    expect(choices[0]).toBe("UTC");
  });

  test.for([
    {
      kind: "old",
      names: ["America/Godthab", "Asia/Calcutta", "Asia/Tokyo"],
    },
    {
      kind: "current",
      names: ["America/Nuuk", "Asia/Kolkata", "Asia/Tokyo", "UTC"],
    },
    {
      kind: "both",
      names: [
        "America/Godthab",
        "America/Nuuk",
        "Asia/Calcutta",
        "Asia/Kolkata",
        "Asia/Tokyo",
      ],
    },
  ])(
    "have their current names when the engine gives $kind names",
    ({ names }) => {
      vi.spyOn(Intl, "supportedValuesOf").mockReturnValue(names);

      expect(timeZoneChoices()).toStrictEqual([
        "UTC",
        "America/Nuuk",
        "Asia/Kolkata",
        "Asia/Tokyo",
      ]);
    },
  );

  test.for([...RENAMED_TIME_ZONES])(
    "%s is offered as %s, on the same clock",
    ([old, current]) => {
      expect(currentTimeZone(old)).toBe(current);
      expect(timeZoneChoices()).toContain(current);
      expect(timeZoneChoices()).not.toContain(old);
      expect(clock(current)).toStrictEqual(clock(old));
    },
  );

  test.for(["Asia/Calcutta", "Asia/Kolkata"])(
    "include the one an engine calls %s when it runs there",
    (timeZone) => {
      const { resolvedOptions } = Intl.DateTimeFormat.prototype;
      vi.spyOn(
        Intl.DateTimeFormat.prototype,
        "resolvedOptions",
      ).mockImplementation(function resolved(this: Intl.DateTimeFormat) {
        return { ...resolvedOptions.call(this), timeZone };
      });

      expect(localTimeZone(timeZoneChoices())).toBe("Asia/Kolkata");
    },
  );
});
