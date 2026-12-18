"use client";

import type { JSX } from "react";
import type { DurationField } from "@/client/features/timer/use-timer-duration-fields.ts";
import { SelectField } from "@/client/shared/ui/field.tsx";

function TimerDurationFields({
  work,
  rest,
}: {
  readonly work: DurationField;
  readonly rest: DurationField;
}): JSX.Element {
  return (
    <>
      <SelectField {...work} />
      <SelectField {...rest} />
    </>
  );
}

export { TimerDurationFields };
