"use client";

import { Combobox } from "@base-ui/react/combobox";
import {
  type ChangeEvent,
  type ComponentProps,
  type JSX,
  type ReactNode,
  useCallback,
  useId,
  useState,
} from "react";
import { COMBOBOX_COPY } from "@/shared/presentation/copy/combobox.ts";
import {
  NativeSelect,
  TextArea,
  TextInput,
} from "@/shared/presentation/ui/field-control.tsx";
import { FIELD_CONTROL } from "@/shared/presentation/ui/field-control-classes.ts";
import { FieldHint } from "@/shared/presentation/ui/field-hint.tsx";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { mergeClasses } from "@/shared/presentation/ui/merge-classes.ts";

// The words around a field's control: its label, an optional hint, and the
// error that the form's last answer found in it, if any.
interface FieldWords {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}

// The attributes a field gives its control, so the control is named by the
// label, described by the hint and the error, and marked invalid while the
// error shows.
interface ControlWiring {
  readonly id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

// A control's own attributes. className adds utilities to the field's look,
// such as a textarea's height.
type ControlProps<Tag extends "input" | "textarea" | "select"> = Omit<
  ComponentProps<Tag>,
  "id" | "aria-describedby" | "aria-invalid"
>;

// The ids of the field's parts, and the wiring for its control.
function useFieldIds({ hint, error }: FieldWords): {
  hintId: string;
  errorId: string;
  wiring: ControlWiring;
} {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const wiring: ControlWiring = { id };
  const describedBy: string[] = [];
  if (hint !== undefined) {
    describedBy.push(hintId);
  }
  if (error !== undefined) {
    describedBy.push(errorId);
    wiring["aria-invalid"] = true;
  }
  if (describedBy.length > 0) {
    wiring["aria-describedby"] = describedBy.join(" ");
  }
  return { hintId, errorId, wiring };
}

// The label, the hint, the control and the error, in that order.
function FieldFrame({
  words: { label, hint, error },
  ids: { hintId, errorId, wiring },
  children,
  className = "",
}: {
  readonly words: FieldWords;
  readonly ids: ReturnType<typeof useFieldIds>;
  readonly children: ReactNode;
  readonly className?: string | undefined;
}): JSX.Element {
  return (
    <div className={mergeClasses("field flex flex-col gap-1.5", className)}>
      <label className="font-medium text-sm" htmlFor={wiring.id}>
        {label}
      </label>
      {hint !== undefined && <FieldHint id={hintId}>{hint}</FieldHint>}
      {children}
      {error !== undefined && (
        <Alert id={errorId} variant="inline">
          {error}
        </Alert>
      )}
    </div>
  );
}

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly disabled?: boolean;
  readonly description?: string;
}

type SelectProps = Omit<
  ComponentProps<"input">,
  "children" | "defaultValue" | "onChange" | "ref" | "type" | "value"
> & {
  readonly value?: string | number | null | undefined;
  readonly defaultValue?: string | number | undefined;
  readonly options: readonly SelectOption[];
  readonly onValueChange?: (value: string) => void;
};

function optionValue(option: SelectOption): string {
  return String(option.value);
}

function sameOption(left: SelectOption, right: SelectOption): boolean {
  return left.value === right.value;
}

// A labelled one-line input, such as a name or an email address.
export function TextField({
  label,
  hint,
  error,
  wrapperClassName = "",
  ...input
}: FieldWords &
  ControlProps<"input"> & { readonly wrapperClassName?: string }): JSX.Element {
  const words = { label, hint, error };
  const ids = useFieldIds(words);
  return (
    <FieldFrame className={wrapperClassName} ids={ids} words={words}>
      <TextInput {...input} {...ids.wiring} />
    </FieldFrame>
  );
}

// A labelled multi-line input, such as the quest's memory.
export function TextAreaField({
  label,
  hint,
  error,
  wrapperClassName = "",
  ...textarea
}: FieldWords &
  ControlProps<"textarea"> & {
    readonly wrapperClassName?: string;
  }): JSX.Element {
  const words = { label, hint, error };
  const ids = useFieldIds(words);
  return (
    <FieldFrame className={wrapperClassName} ids={ids} words={words}>
      <TextArea {...textarea} {...ids.wiring} />
    </FieldFrame>
  );
}

// A labelled browser select menu of fixed options, such as a timer length.
// The user picks one option and cannot type.
export function NativeSelectField({
  label,
  hint,
  error,
  wrapperClassName = "",
  onValueChange,
  ...select
}: FieldWords &
  Omit<ControlProps<"select">, "children" | "onChange"> & {
    readonly options: ComponentProps<typeof NativeSelect>["options"];
    readonly onValueChange?: ((value: string) => void) | undefined;
    readonly wrapperClassName?: string;
  }): JSX.Element {
  const words = { label, hint, error };
  const ids = useFieldIds(words);
  const change = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      onValueChange?.(event.currentTarget.value);
    },
    [onValueChange],
  );
  return (
    <FieldFrame className={wrapperClassName} ids={ids} words={words}>
      <NativeSelect {...select} {...ids.wiring} onChange={change} />
    </FieldFrame>
  );
}

export function SelectControl({
  options,
  onValueChange,
  value,
  defaultValue,
  name,
  form,
  required,
  disabled,
  className = "",
  ...input
}: SelectProps): JSX.Element {
  const [popupContainer, setPopupContainer] = useState<HTMLElement | null>(
    null,
  );
  const setInput = useCallback((element: HTMLInputElement | null): void => {
    setPopupContainer(
      element?.closest<HTMLElement>("dialog, [role=dialog]") ?? null,
    );
  }, []);
  const choose = useCallback(
    (
      option: SelectOption | null,
      details: Combobox.Root.ChangeEventDetails,
    ): void => {
      if (option === null) {
        details.cancel();
        if (details.reason === "escape-key") {
          details.allowPropagation();
        }
        return;
      }
      onValueChange?.(optionValue(option));
    },
    [onValueChange],
  );
  // Escape closes the list and keeps the chosen option's text.
  const edit = useCallback(
    (_text: string, details: Combobox.Root.ChangeEventDetails): void => {
      if (details.reason === "escape-key") {
        details.cancel();
      }
    },
    [],
  );
  const selected = options.find((option) => option.value === value) ?? null;
  const initial =
    options.find((option) => option.value === defaultValue) ??
    options.find((option) => option.disabled !== true) ??
    null;
  let selection: SelectOption | null | undefined;
  if (value !== undefined) {
    selection = selected;
  }
  return (
    <Combobox.Root
      items={options}
      value={selection}
      defaultValue={initial}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
      onInputValueChange={edit}
      itemToStringValue={optionValue}
      isItemEqualToValue={sameOption}
      onValueChange={choose}
    >
      <Combobox.Input
        {...input}
        className={mergeClasses(FIELD_CONTROL, className)}
        ref={setInput}
      />
      <Combobox.Portal container={popupContainer ?? undefined}>
        <Combobox.Positioner
          className="z-(--z-popover) w-combobox"
          data-combobox="positioner"
          sideOffset={4}
          positionMethod="fixed"
        >
          <Combobox.Popup
            className="max-h-combobox-options overflow-y-auto rounded-control border border-line bg-surface p-1 text-foreground shadow-control"
            data-combobox="popup"
          >
            <Combobox.Empty
              aria-label={COMBOBOX_COPY.searchStatus}
              className="not-empty:px-2 not-empty:py-1 not-empty:text-sm text-muted"
            >
              {COMBOBOX_COPY.noMatches}
            </Combobox.Empty>
            <Combobox.List>
              {(option: SelectOption): JSX.Element => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  disabled={option.disabled}
                  className="flex min-h-target cursor-default flex-col justify-center rounded-control px-2 py-1 text-sm data-highlighted:bg-field data-selected:font-semibold data-disabled:text-muted"
                  aria-label={option.label}
                  aria-description={option.description}
                >
                  <span>{option.label}</span>
                  {option.description !== undefined && (
                    <span className="font-normal text-muted text-xs">
                      {option.description}
                    </span>
                  )}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

// A labelled choice of one option from a list, such as a quest's list.
export function SelectField({
  label,
  hint,
  error,
  className = "",
  wrapperClassName,
  ...select
}: FieldWords &
  Omit<SelectProps, keyof ControlWiring> & {
    readonly wrapperClassName?: string;
  }): JSX.Element {
  const words = { label, hint, error };
  const ids = useFieldIds(words);
  return (
    <FieldFrame className={wrapperClassName} ids={ids} words={words}>
      <div className="relative">
        <SelectControl
          className={mergeClasses("appearance-none pe-9", className)}
          {...select}
          {...ids.wiring}
        />
        <Icon
          className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted"
          name="chevron-down"
        />
      </div>
    </FieldFrame>
  );
}
