"use client";

import {
  type ComponentProps,
  createContext,
  type FocusEvent,
  type JSX,
  type ReactNode,
  use,
  useLayoutEffect,
  useRef,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { DialogActions } from "@/components/base/dialog-actions.tsx";
import { LABEL_FOCUS } from "@/components/base/focus-classes.ts";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";
import { formatCount } from "@/copy/shared/count.ts";

interface Back {
  readonly label: string;
  readonly run: () => void;
}
interface StepBack extends Back {
  readonly disabled: boolean;
}
const StepBackContext = createContext<StepBack | undefined>(undefined);
StepBackContext.displayName = "Dialog Step Back";

function StepMark({ className }: { readonly className: string }): JSX.Element {
  return (
    <span
      aria-hidden={true}
      className={mergeClasses(
        "size-rule-mark shrink-0 rotate-45 bg-header-gold",
        className,
      )}
    />
  );
}

function DialogStepForm(
  props: Omit<ComponentProps<"form">, "className">,
): JSX.Element {
  return <Stack {...props} as="form" gap={4} />;
}

// While closeDisabled is true, such as while a step saves, the dialog can't
// close and Back does nothing. Focus moves to the control marked with
// data-step-start, or else to the first button, when the step changes and when
// the focused control gives way to other content, such as once a step loads.
function StepDialog({
  label,
  steps,
  current,
  children,
  back,
  open,
  closeDisabled = false,
  ...dialog
}: Pick<
  ComponentProps<typeof FormDialog>,
  | "title"
  | "closeLabel"
  | "closeDisabled"
  | "children"
  | "trigger"
  | "open"
  | "onOpenChange"
> & {
  readonly label: string;
  readonly steps: readonly string[];
  readonly current: number;
  readonly back?: Back | undefined;
}): JSX.Element {
  const stepRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef(current);
  const focusedRef = useRef<Element | undefined>(undefined);
  function noteFocus(event: FocusEvent): void {
    focusedRef.current = event.target;
  }
  useLayoutEffect(() => {
    const isNewStep = previousRef.current !== current;
    previousRef.current = current;
    if (open !== true) {
      focusedRef.current = undefined;
      return;
    }
    const isFocusLost =
      focusedRef.current?.isConnected === false &&
      document.activeElement === document.body;
    if (isNewStep || isFocusLost) {
      const step = stepRef.current;
      const start =
        step?.querySelector<HTMLElement>("[data-step-start]") ??
        step?.querySelector("button");
      start?.focus();
    }
  });
  return (
    <FormDialog {...dialog} open={open} closeDisabled={closeDisabled}>
      <Stack data-dialog-steps="" gap={4} onFocus={noteFocus} ref={stepRef}>
        <ol
          className="-mt-1 flex list-none items-center gap-2 p-0 font-label text-sm font-semibold tracking-(--label-tracking) text-muted label-caps"
          aria-label={label}
        >
          {steps.map((name, index) => {
            let mark: "step" | undefined;
            let number = "border-current";
            if (index === current) {
              mark = "step";
              number = "border-rubric bg-rubric text-field";
            }
            return (
              <li
                key={name}
                className="inline-flex items-center gap-1.5 aria-[current=step]:text-foreground"
                aria-current={mark}
              >
                {index > 0 && <StepMark className="me-1" />}
                <span
                  className={mergeClasses(
                    "inline-grid size-4.5 place-items-center rounded-full border text-step-number leading-none tracking-normal normal-caps",
                    number,
                  )}
                  aria-hidden="true"
                >
                  {formatCount(index + 1)}
                </span>
                {name}
              </li>
            );
          })}
        </ol>
        <StepBackContext value={back && { ...back, disabled: closeDisabled }}>
          {children}
        </StepBackContext>
      </Stack>
    </FormDialog>
  );
}

function DialogChoice<Value extends string>({
  group,
  value,
  checked,
  name,
  hint,
  icon,
  onChoose,
}: {
  readonly group: string;
  readonly value: Value;
  readonly checked: boolean;
  readonly name: string;
  readonly hint: string;
  readonly icon: ComponentProps<typeof Icon>["name"];
  readonly onChoose: (value: Value) => void;
}): JSX.Element {
  function choose(): void {
    onChoose(value);
  }
  return (
    <label
      className={mergeClasses(
        "relative flex min-h-target cursor-pointer flex-col items-center gap-1 rounded-control border border-line-soft bg-field px-2 pt-3 pb-2.5 text-center hover:border-primary has-checked:inset-ring has-checked:inset-ring-line has-checked:border-line has-checked:bg-secondary-surface",
        LABEL_FOCUS,
      )}
    >
      <input
        type="radio"
        name={group}
        value={value}
        checked={checked}
        data-step-start={checked || undefined}
        onChange={choose}
        className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-control opacity-0"
      />
      <Icon line="glyph" name={icon} size="choice" tone="line" />
      <Stack as="span" gap={1}>
        <span className="font-heading leading-tight font-semibold">
          {checked === true && (
            <StepMark className="me-1.5 inline-block align-middle" />
          )}
          {name}
        </span>
        <span className="text-xs leading-snug text-muted">{hint}</span>
      </Stack>
    </label>
  );
}

function DialogStepFoot({
  children,
}: {
  readonly children?: ReactNode;
}): JSX.Element {
  const back = use(StepBackContext);
  return (
    <DialogActions sticky={true}>
      {back !== undefined && (
        <Button
          variant="back"
          icon="chevron-left"
          className="sm:me-auto"
          disabled={back.disabled}
          onClick={back.run}
        >
          {back.label}
        </Button>
      )}
      {children}
    </DialogActions>
  );
}

export { DialogChoice, DialogStepFoot, DialogStepForm, StepDialog };
