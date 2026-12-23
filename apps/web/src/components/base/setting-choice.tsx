import type { ChangeEventHandler, JSX } from "react";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Switch } from "@/components/base/switch.tsx";
import { useFieldIds } from "@/hooks/shared/use-field-ids.ts";

function SettingChoice({
  name,
  label,
  hint,
  checked,
  onChange,
}: {
  readonly name: string;
  readonly label: string;
  readonly hint: string;
  readonly checked: boolean;
  readonly onChange?: ChangeEventHandler<HTMLInputElement>;
}): JSX.Element {
  const { hintId, wiring } = useFieldIds({ hint });
  return (
    <div>
      <label
        className="flex min-h-target cursor-pointer items-center justify-between gap-3"
        htmlFor={wiring.id}
      >
        <span>{label}</span>
        <Switch {...wiring} checked={checked} name={name} onChange={onChange} />
      </label>
      <FieldHint id={hintId}>{hint}</FieldHint>
    </div>
  );
}

export { SettingChoice };
