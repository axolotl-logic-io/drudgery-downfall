"use client";

import { Combobox } from "@base-ui/react/combobox";
import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type ComponentProps,
  type ElementType,
  type JSX,
  useCallback,
  useState,
} from "react";
import {
  NativeSelect,
  SelectArrow,
  TextArea,
  TextInput,
} from "@/components/base/field-control.tsx";
import {
  ARROW_CONTROL,
  FIELD_CONTROL,
} from "@/components/base/field-control-classes.ts";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { POPUP_SURFACE } from "@/components/base/popup-classes.ts";
import { Stack } from "@/components/base/stack.tsx";
import {
  type ControlWiring,
  type FieldWords,
  useFieldIds,
} from "@/hooks/shared/use-field-ids.ts";

type ControlProps<Tag extends "input" | "textarea" | "select"> = Omit<
  ComponentProps<Tag>,
  "id" | "aria-describedby" | "aria-invalid"
>;

type FieldProps = FieldWords & { readonly wrapperClassName?: string };

function Field({
  control: Control,
  label,
  hint,
  error,
  wrapperClassName = "",
  ...attributes
}: FieldProps & { readonly control: ElementType }): JSX.Element {
  const { hintId, errorId, wiring } = useFieldIds({ hint, error });
  return (
    <Stack className={wrapperClassName} gap={2}>
      <label className="text-sm font-medium" htmlFor={wiring.id}>
        {label}
      </label>
      {hint !== undefined && <FieldHint id={hintId}>{hint}</FieldHint>}
      <Control {...attributes} {...wiring} />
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

function ArrowSelect({
  className = "",
  listLabel,
  ...select
}: Omit<SelectProps, "label"> & {
  readonly listLabel: string;
}): JSX.Element {
  return (
    <SelectArrow>
      <SelectControl
        className={mergeClasses(ARROW_CONTROL, className)}
        {...select}
        label={listLabel}
      />
    </SelectArrow>
  );
}

function TextField(props: FieldProps & ControlProps<"input">): JSX.Element {
  return <Field {...props} control={TextInput} />;
}

function TextAreaField(
  props: FieldProps & ControlProps<"textarea">,
): JSX.Element {
  return <Field {...props} control={TextArea} />;
}

function NativeSelectField({
  onValueChange,
  ...select
}: FieldProps &
  Omit<ControlProps<"select">, "children" | "onChange"> & {
    readonly options: ComponentProps<typeof NativeSelect>["options"];
    readonly onValueChange?: ((value: string) => void) | undefined;
  }): JSX.Element {
  function onChange(event: ChangeEvent<HTMLSelectElement>): void {
    onValueChange?.(event.currentTarget.value);
  }
  const props = { ...select, onChange };
  return <Field {...props} control={NativeSelect} />;
}

function SelectControl({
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
  const t = useTranslations();
  const [popupContainer, setPopupContainer] = useState<HTMLElement | null>(
    null,
  );
  const setInput = useCallback((element: HTMLInputElement | null): void => {
    setPopupContainer(
      element?.closest<HTMLElement>("dialog, [role=dialog]") ?? null,
    );
  }, []);
  function choose(
    option: SelectOption | null,
    details: Combobox.Root.ChangeEventDetails,
  ): void {
    if (option === null) {
      details.cancel();
      if (details.reason === "escape-key") {
        details.allowPropagation();
      }
      return;
    }
    onValueChange?.(optionValue(option));
  }
  function edit(
    _text: string,
    details: Combobox.Root.ChangeEventDetails,
  ): void {
    if (details.reason === "escape-key") {
      details.cancel();
    }
  }
  const selected = options.find((option) => option.value === value) ?? null;
  const initial =
    options.find((option) => option.value === defaultValue) ??
    options.find((option) => option.disabled !== true) ??
    null;
  const selection: SelectOption | null | undefined =
    value === undefined ? undefined : selected;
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
            className={mergeClasses(
              POPUP_SURFACE,
              "max-h-combobox-options overflow-y-auto text-foreground",
            )}
            data-combobox="popup"
          >
            <Combobox.Empty
              aria-label={t("combobox.searchStatus")}
              className="text-muted not-empty:px-2 not-empty:py-1 not-empty:text-sm"
            >
              {t("combobox.noMatches")}
            </Combobox.Empty>
            <Combobox.List aria-label={label}>
              {(option: SelectOption): JSX.Element => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  disabled={option.disabled}
                  className="flex min-h-target cursor-default flex-col justify-center rounded-control px-2 py-1 text-sm data-disabled:text-muted data-highlighted:bg-row-highlight data-selected:font-semibold"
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

function SelectField(
  props: FieldProps & Omit<SelectProps, keyof ControlWiring | "label">,
): JSX.Element {
  const labelled = { ...props, listLabel: props.label };
  return <Field {...labelled} control={ArrowSelect} />;
}

export {
  NativeSelectField,
  SelectControl,
  SelectField,
  TextAreaField,
  TextField,
};
