"use client";

import { type ChangeEvent, type JSX, useOptimistic, useState } from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { SettingChoice } from "@/client/base/setting-choice.tsx";
import { useRequest } from "@/client/shared/use-request.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";

/** Shows a choice at once, and goes back to the saved one if saving fails. */
function SettingSwitch({
  name,
  label,
  hint,
  failed,
  isOn,
  save,
  onSaved,
}: {
  readonly name: string;
  readonly label: string;
  readonly hint: string;
  readonly failed: string;
  readonly isOn: boolean;
  readonly save: (isOn: boolean) => Promise<ActionResult>;
  readonly onSaved?: (isOn: boolean) => void;
}): JSX.Element {
  const { request } = useRequest(failed);
  const [saved, setSaved] = useState(isOn);
  const [shown, showChoice] = useOptimistic(saved);

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const choice = event.currentTarget.checked;
    reportAsyncEventFailure(
      request(
        async (): Promise<ActionResult> => {
          const result = await save(choice);
          if (result.kind === "saved") {
            setSaved(choice);
            onSaved?.(choice);
          }
          return result;
        },
        () => {
          showChoice(choice);
        },
      ),
    );
  }

  return (
    <SettingChoice
      checked={shown}
      hint={hint}
      label={label}
      name={name}
      onChange={choose}
    />
  );
}

export { SettingSwitch };
