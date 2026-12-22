import { type ChangeEventHandler, type JSX, useId } from "react";
import { FieldHint } from "./field-hint.tsx";
import { Switch } from "./switch.tsx";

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
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div>
      <label
        className="flex min-h-target cursor-pointer items-center justify-between gap-3"
        htmlFor={id}
      >
        <span>{label}</span>
        <Switch
          aria-describedby={hintId}
          checked={checked}
          id={id}
          name={name}
          onChange={onChange}
        />
      </label>
      <FieldHint id={hintId}>{hint}</FieldHint>
    </div>
  );
}

export { SettingChoice };
