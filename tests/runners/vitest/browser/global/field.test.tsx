import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { boxOf } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  NativeSelectField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/base/field.tsx";

const LABEL = "Cadence";
const OPTIONS = [{ value: "daily", label: "Every day" }];
// The site's target size, in pixels.
const TARGET = 44;

const FIELDS: readonly {
  readonly name: string;
  readonly field: (isDisabled: boolean) => JSX.Element;
}[] = [
  {
    name: "a text field",
    field: (isDisabled: boolean) => (
      <TextField disabled={isDisabled} label={LABEL} />
    ),
  },
  {
    name: "a text area",
    field: (isDisabled: boolean) => (
      <TextAreaField disabled={isDisabled} label={LABEL} rows={1} />
    ),
  },
  {
    name: "a select menu",
    field: (isDisabled: boolean) => (
      <NativeSelectField
        disabled={isDisabled}
        label={LABEL}
        options={OPTIONS}
      />
    ),
  },
  {
    name: "a select",
    field: (isDisabled: boolean) => (
      <SelectField disabled={isDisabled} label={LABEL} options={OPTIONS} />
    ),
  },
];

describe("a field's control", () => {
  test.for(FIELDS)("$name is tall enough to tap", async ({ field }) => {
    await render(field(false));
    const { height } = await boxOf(page.getByLabelText(LABEL).element());

    expect(height).toBeGreaterThanOrEqual(TARGET);
  });

  test.for(FIELDS)("$name looks disabled while it is", async ({ field }) => {
    const screen = await render(field(false));
    const control = page.getByLabelText(LABEL).element();
    const enabled = Number(getComputedStyle(control).opacity);
    await screen.rerender(field(true));

    expect(Number(getComputedStyle(control).opacity)).toBeLessThan(enabled);
    expect(getComputedStyle(control).cursor).toBe("not-allowed");
  });
});
