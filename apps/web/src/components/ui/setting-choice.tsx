import { type ChangeEventHandler, type JSX, useId } from "react";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { FieldHint } from "./field-hint.tsx";
import { Switch } from "./switch.tsx";

function SettingChoice({
  name,
  label,
  hint,
  checked,
  onChange,
  kind,
}: {
  readonly name: string;
  readonly label: string;
  readonly hint: string;
  readonly checked: boolean;
  readonly onChange?: ChangeEventHandler<HTMLInputElement>;
  readonly kind: "checkbox" | "switch";
}): JSX.Element {
  const id = useId();
  const hintId = `${id}-hint`;
  let layout = "gap-2";
  if (kind === "switch") {
    layout = "justify-between gap-3";
  }

  return (
    <div>
      <label
        className={mergeClasses(
          "flex min-h-target cursor-pointer items-center",
          layout,
        )}
        htmlFor={id}
      >
        {kind === "checkbox" && (
          <input
            aria-describedby={hintId}
            className="m-0 size-6 shrink-0 cursor-pointer accent-accent"
            defaultChecked={checked}
            id={id}
            name={name}
            type="checkbox"
          />
        )}
        <span>{label}</span>
        {kind === "switch" && (
          <Switch
            aria-describedby={hintId}
            checked={checked}
            id={id}
            name={name}
            onChange={onChange}
          />
        )}
      </label>
      <FieldHint id={hintId}>{hint}</FieldHint>
    </div>
  );
}

export { SettingChoice };
