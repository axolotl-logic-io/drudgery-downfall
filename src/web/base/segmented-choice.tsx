"use client";

import { type JSX, useId } from "react";
import { LABEL_FOCUS } from "@/web/base/focus-classes.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";

interface Segment<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly tone?: "danger" | undefined;
}

function SegmentedOption<Value extends string>({
  segment: { value, label, tone },
  group,
  checked,
  disabled,
  onChoose,
}: {
  readonly segment: Segment<Value>;
  readonly group: string;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onChoose: (value: Value) => void;
}): JSX.Element {
  function choose(): void {
    onChoose(value);
  }
  return (
    <label
      className={mergeClasses(
        "relative -ms-px flex min-h-target min-w-0 flex-auto cursor-pointer items-center justify-center border border-line px-3 text-center text-sm font-medium first:ms-0 first:rounded-s-control last:rounded-e-control hover:bg-row-highlight has-checked:bg-primary has-checked:text-on-primary has-disabled:cursor-not-allowed has-disabled:opacity-50",
        tone === "danger" && "text-danger",
        LABEL_FOCUS,
      )}
    >
      <input
        type="radio"
        name={group}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={choose}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
      />
      {label}
    </label>
  );
}

/** One choice from a few short options, shown side by side. */
function SegmentedChoice<Value extends string>({
  label,
  segments,
  value,
  disabled = false,
  onChoose,
}: {
  readonly label: string;
  readonly segments: readonly Segment<Value>[];
  readonly value: Value;
  readonly disabled?: boolean;
  readonly onChoose: (value: Value) => void;
}): JSX.Element {
  const group = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex max-w-full">
      {segments.map((segment) => (
        <SegmentedOption
          key={segment.value}
          segment={segment}
          group={group}
          checked={segment.value === value}
          disabled={disabled}
          onChoose={onChoose}
        />
      ))}
    </div>
  );
}

export { SegmentedChoice };
