import type { ComponentProps, JSX } from "react";
import { FIELD_CONTROL } from "@/components/ui/field-control-classes.ts";
import { mergeClasses } from "./merge-classes.ts";

function TextInput({
  className = "",
  ...props
}: ComponentProps<"input">): JSX.Element {
  return (
    <input {...props} className={mergeClasses(FIELD_CONTROL, className)} />
  );
}

// How the text in a TextArea looks. A note is set in the hand its reader sees
// it in, and larger where the note is the whole page's subject.
const WRITING = {
  plain: "",
  note: "font-heading text-sm italic",
  "large-note": "font-heading text-base italic",
};

function TextArea({
  writing = "plain",
  className,
  ...props
}: ComponentProps<"textarea"> & {
  readonly writing?: keyof typeof WRITING;
}): JSX.Element {
  return (
    <textarea
      {...props}
      className={mergeClasses(FIELD_CONTROL, WRITING[writing], className)}
    />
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
    <select
      {...props}
      className={mergeClasses(FIELD_CONTROL, "truncate", className)}
    >
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

export { NativeSelect, TextArea, TextInput };
