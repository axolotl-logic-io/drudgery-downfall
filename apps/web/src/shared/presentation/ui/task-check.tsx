import type { JSX, MouseEvent } from "react";
import { CheckSquare } from "@/shared/presentation/ui/check-square.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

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
  let marked: true | undefined;
  if (busy === true) {
    change = undefined;
    click = refuse;
    marked = true;
  }
  return (
    <span className="task-check group/task relative grid size-target shrink-0 place-items-center has-aria-disabled:opacity-60 has-disabled:opacity-60 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:-outline-offset-(--focus-offset)">
      <input
        aria-label={label}
        aria-disabled={marked}
        checked={checked}
        disabled={disabled}
        id={id}
        onChange={change}
        onClick={click}
        readOnly={change === undefined}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
        type="checkbox"
      />
      <CheckSquare
        mark={appearance}
        compact={compact}
        className="group-has-[:enabled:not([aria-disabled]):hover]/task:border-primary"
      >
        {mark}
      </CheckSquare>
    </span>
  );
}

export { TaskCheck };
