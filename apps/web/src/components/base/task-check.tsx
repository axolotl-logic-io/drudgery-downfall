import type { JSX, MouseEvent } from "react";
import { CheckSquare } from "@/components/base/check-square.tsx";
import { LABEL_FOCUS } from "@/components/base/focus-classes.ts";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";

// Stops a click on a busy checkbox from changing it.
function refuse(event: MouseEvent<HTMLInputElement>): void {
  event.preventDefault();
}

// A task's checkbox: the same square as a streak's day on Home, filled and
// checked when the task is checked off. The native checkbox covers the
// whole target, unseen, so it keeps its role, label and keyboard use. id
// lets a <label> around the task's text name it. While busy, such as while
// a check-off saves, it refuses changes but keeps focus, which a disabled
// checkbox would drop.
function TaskCheck({
  id,
  checked,
  onChange,
  label,
  disabled = false,
  busy = false,
  compact = false,
}: {
  readonly id?: string;
  readonly checked: boolean;
  readonly onChange: (() => void) | undefined;
  readonly label?: string | undefined;
  readonly compact?: boolean;
  readonly disabled?: boolean;
  readonly busy?: boolean;
}): JSX.Element {
  let mark: JSX.Element | undefined;
  let appearance: "checked" | "unchecked" = "unchecked";
  if (checked) {
    mark = <Icon name="check" />;
    appearance = "checked";
  }
  let change = onChange;
  let click: typeof refuse | undefined;
  if (busy === true) {
    change = undefined;
    click = refuse;
  }
  return (
    <span
      className={mergeClasses(
        "group/task relative grid size-target shrink-0 place-items-center has-disabled:opacity-50 has-aria-disabled:opacity-50",
        LABEL_FOCUS,
        "has-[:focus-visible]:-outline-offset-(--focus-offset)",
      )}
    >
      <input
        aria-label={label}
        aria-disabled={busy || undefined}
        checked={checked}
        disabled={disabled}
        id={id}
        onChange={change}
        onClick={click}
        readOnly={change === undefined}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
        type="checkbox"
      />
      <CheckSquare mark={appearance} compact={compact}>
        {mark}
      </CheckSquare>
    </span>
  );
}

export { TaskCheck };
