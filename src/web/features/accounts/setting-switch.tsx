"use client";

import { type ChangeEvent, type JSX, useOptimistic, useState } from "react";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { SettingChoice } from "@/web/base/setting-choice.tsx";
import { useAction } from "@/web/shared/use-action.ts";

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
  const { start } = useAction(failed);
  const [saved, setSaved] = useState(isOn);
  const [shown, showChoice] = useOptimistic(saved);

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const choice = event.currentTarget.checked;
    start(() => save(choice), {
      show: () => {
        showChoice(choice);
      },
      onSaved: () => {
        setSaved(choice);
        onSaved?.(choice);
      },
    });
  }

  return <SettingChoice checked={shown} hint={hint} label={label} name={name} onChange={choose} />;
}

export { SettingSwitch };
