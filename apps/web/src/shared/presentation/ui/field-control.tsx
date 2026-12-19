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

export { TextArea, TextInput };
