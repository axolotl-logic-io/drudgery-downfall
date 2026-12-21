import type { ComponentProps, JSX } from "react";
import { FIELD_CONTROL } from "@/shared/presentation/ui/field-control-classes.ts";
import { mergeClasses } from "./merge-classes.ts";

function TextInput({
  className = "",
  ...props
}: ComponentProps<"input">): JSX.Element {
  return (
    <input {...props} className={mergeClasses(FIELD_CONTROL, className)} />
  );
}

function TextArea({
  className = "",
  ...props
}: ComponentProps<"textarea">): JSX.Element {
  return (
    <textarea {...props} className={mergeClasses(FIELD_CONTROL, className)} />
  );
}

// One choice in a NativeSelect.
interface NativeSelectOption {
  readonly value: string | number;
  readonly label: string;
}

// A browser select menu of fixed options: the user picks one and cannot
// type.
function NativeSelect({
  className = "",
  options,
  ...props
}: Omit<ComponentProps<"select">, "children"> & {
  readonly options: readonly NativeSelectOption[];
}): JSX.Element {
  return (
    <select {...props} className={mergeClasses(FIELD_CONTROL, className)}>
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

export { NativeSelect, TextArea, TextInput };
