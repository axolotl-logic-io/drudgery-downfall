"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { DEFAULT_TIME_ZONE } from "@/shared/constants/accounts.ts";
import { SelectField } from "@/web/base/field.tsx";
import { localTimeZone } from "@/web/features/accounts/time-zone.ts";
import { useIsHydrated, useSettling } from "@/web/shared/use-hydrated.ts";

function TimeZoneField({
  choices,
  saved,
  error,
}: {
  readonly choices: readonly string[];
  readonly saved?: string | undefined;
  readonly error?: string | undefined;
}): JSX.Element {
  const t = useTranslations();
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const isHydrated = useIsHydrated();
  const settling = useSettling();
  function choose(timeZone: string): void {
    setChosen(timeZone);
  }
  let value = chosen ?? saved;
  if (value === undefined && isHydrated) {
    value = localTimeZone(choices);
  }
  return (
    <SelectField
      label={t("account.timeZoneLabel")}
      hint={t("account.timeZoneHint")}
      error={error}
      data-settling={settling}
      name="timeZone"
      value={value ?? DEFAULT_TIME_ZONE}
      onValueChange={choose}
      options={choices.map((name) => ({
        value: name,
        label: name.replaceAll("_", " "),
      }))}
    />
  );
}

export { TimeZoneField };
