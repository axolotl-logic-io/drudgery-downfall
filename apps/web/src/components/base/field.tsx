"use client";

import { Combobox } from "@base-ui/react/combobox";
import {
  type ChangeEvent,
  type ComponentProps,
  type JSX,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import {
  NativeSelect,
  TextArea,
  TextInput,
} from "@/components/base/field-control.tsx";
import { FIELD_CONTROL } from "@/components/base/field-control-classes.ts";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";
import { COMBOBOX_COPY } from "@/copy/shared/combobox.ts";
import {
  type ControlWiring,
  type FieldWords,
  useFieldIds,
} from "@/hooks/shared/use-field-ids.ts";

// A control's own attributes. className adds utilities to the field's look,
// such as a textarea's height.
type ControlProps<Tag extends "input" | "textarea" | "select"> = Omit<
  ComponentProps<Tag>,
  "id" | "aria-describedby" | "aria-invalid"
>;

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
    <Stack className={mergeClasses("field", className)} gap={2}>
      <label className="text-sm font-medium" htmlFor={wiring.id}>
        {label}
      </label>
      {hint !== undefined && <FieldHint id={hintId}>{hint}</FieldHint>}
      {children}
      {error !== undefined && (
        <Alert id={errorId} variant="inline">
          {error}
        </Alert>
      )}
    </Stack>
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
  | "aria-label"
  | "children"
  | "defaultValue"
  | "onChange"
  | "ref"
  | "type"
  | "value"
> & {
  readonly label: string;
  readonly value?: string | number | null | undefined;
  readonly defaultValue?: string | number | undefined;
  readonly options: readonly SelectOption[];
  readonly onValueChange?: (value: string) => void;
};

function optionValue(option: SelectOption): string {
  return String(option.value);
}

function isSameOption(left: SelectOption, right: SelectOption): boolean {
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

// A choice of one option from a list. The label names the input and the list
// it opens, and doesn't show.
export function SelectControl({
  label,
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
      isItemEqualToValue={isSameOption}
      onValueChange={choose}
    >
      <Combobox.Input
        {...input}
        aria-label={label}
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
              className="text-muted not-empty:px-2 not-empty:py-1 not-empty:text-sm"
            >
              {COMBOBOX_COPY.noMatches}
            </Combobox.Empty>
            <Combobox.List aria-label={label}>
              {(option: SelectOption): JSX.Element => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  disabled={option.disabled}
                  className="flex min-h-target cursor-default flex-col justify-center rounded-control px-2 py-1 text-sm data-disabled:text-muted data-highlighted:bg-field data-selected:font-semibold"
                >
                  <span>{option.label}</span>
                  {option.description !== undefined && (
                    <span className="text-xs font-normal text-muted">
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
  Omit<SelectProps, keyof ControlWiring | "label"> & {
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
          label={label}
        />
        <Icon
          className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2"
          name="chevron-down"
          tone="muted"
        />
      </div>
    </FieldFrame>
  );
}
