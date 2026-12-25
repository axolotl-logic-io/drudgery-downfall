import type { ComponentProps, JSX, ReactNode } from "react";
import {
  ARROW_CONTROL,
  FIELD_CONTROL,
} from "@/components/base/field-control-classes.ts";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function TextInput({
  className = "",
  ...props
}: ComponentProps<"input">): JSX.Element {
  return (
    <input {...props} className={mergeClasses(FIELD_CONTROL, className)} />
  );
}

const TEXT_VARIANTS = {
  plain: "",
  italic: "font-heading text-sm italic",
};

function TextArea({
  variant = "plain",
  className,
  ...props
}: ComponentProps<"textarea"> & {
  readonly variant?: keyof typeof TEXT_VARIANTS;
}): JSX.Element {
  return (
    <textarea
      {...props}
      className={mergeClasses(FIELD_CONTROL, TEXT_VARIANTS[variant], className)}
    />
  );
}

function SelectArrow({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="relative w-full min-w-0">
      {children}
      <span className="pointer-events-none absolute inset-e-3 top-1/2 flex -translate-y-1/2 peer-disabled:opacity-50">
        <Icon name="chevron-down" tone="muted" />
      </span>
    </div>
  );
}

interface NativeSelectOption {
  readonly value: string | number;
  readonly label: string;
}

function NativeSelect({
  className = "",
  options,
  ...props
}: Omit<ComponentProps<"select">, "children"> & {
  readonly options: readonly NativeSelectOption[];
}): JSX.Element {
  return (
    <SelectArrow>
      <select
        {...props}
        className={mergeClasses(
          FIELD_CONTROL,
          ARROW_CONTROL,
          "truncate",
          className,
        )}
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </SelectArrow>
  );
}

export { NativeSelect, SelectArrow, TextArea, TextInput };
