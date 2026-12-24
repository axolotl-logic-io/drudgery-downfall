import type { ComponentProps, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

// A two-state setting with the browser's checkbox keyboard and label behavior.
function Switch({
  checked,
  className = "",
  ...props
}: Omit<
  ComponentProps<"input">,
  "type" | "role" | "aria-checked" | "checked" | "defaultChecked"
> & {
  readonly checked: boolean;
}): JSX.Element {
  return (
    <input
      {...props}
      aria-checked={checked}
      checked={checked}
      className={mergeClasses(
        "border-(length:--line-width) m-0 h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border-line border-solid bg-field bg-left bg-size-(--background-size-switch-knob) bg-switch-knob bg-no-repeat text-muted checked:border-accent checked:bg-accent checked:bg-right checked:text-on-accent disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition-switch motion-safe:duration-(--action-transition) motion-safe:ease-out forced-colors:text-system-ink forced-colors:checked:bg-system-highlight forced-colors:checked:text-system-highlight-text",
        className,
      )}
      role="switch"
      type="checkbox"
    />
  );
}

export { Switch };
