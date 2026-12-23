// Every control shows the theme's one focus outline, on itself or on the box
// that stands in for it.

import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { AddBoxField } from "@/components/base/add-box.tsx";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import { DialogChoice } from "@/components/base/dialog-steps.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import { Switch } from "@/components/base/switch.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { THEMES } from "@/components/features/appearance/themes.ts";
import { tabForward } from "../../../support/stable/browser.ts";
import { requireTestCondition } from "../../../support/test-condition.ts";
import { applyTheme } from "../../themes/theme-test-kit.ts";

const LABEL = "Water the seedlings";

function noop(): void {
  // These tests only move focus.
}

function outlineOf(element: Element): string {
  const { outlineStyle, outlineWidth, outlineColor } =
    getComputedStyle(element);
  return `${outlineStyle} ${outlineWidth} ${outlineColor}`;
}

// The outline the theme's tokens describe, as the browser computes it.
function themeOutline(): string {
  const sample = document.createElement("div");
  sample.style.outline = "var(--focus-outline)";
  document.body.append(sample);
  const outline = outlineOf(sample);
  sample.remove();
  return outline;
}

const CONTROLS: readonly {
  readonly name: string;
  readonly control: JSX.Element;
  // The part that shows the focus: the control, or the box around it.
  readonly outlined: "control" | "box";
}[] = [
  {
    name: "a search field",
    control: <SearchField label={LABEL} onValueChange={noop} value="" />,
    outlined: "box",
  },
  {
    name: "a dialog's choice",
    control: (
      <DialogChoice
        checked={true}
        group="kind"
        hint="Things to check off."
        icon="list-task"
        name={LABEL}
        onChoose={noop}
        value="task"
      />
    ),
    outlined: "box",
  },
  {
    name: "a task's checkbox",
    control: <TaskCheck checked={false} label={LABEL} onChange={noop} />,
    outlined: "box",
  },
  {
    name: "a checkbox",
    control: <ChoiceField label={LABEL} type="checkbox" />,
    outlined: "control",
  },
  {
    name: "a switch",
    control: <Switch aria-label={LABEL} checked={false} onChange={noop} />,
    outlined: "control",
  },
  {
    name: "a field in an add box",
    control: <AddBoxField aria-label={LABEL} />,
    outlined: "control",
  },
];

// The input that has focus, and the box right around it.
function focusedParts(): { control: Element; box: Element } {
  const { activeElement: control } = document;
  requireTestCondition(
    control instanceof HTMLInputElement && control.parentElement !== null,
    "Tab reaches the control",
  );
  return { control, box: control.parentElement };
}

// Whether people can see an outline on this part. An unseen input keeps its
// own under its box's.
function isOutlined(part: Element): boolean {
  const { opacity, outlineStyle } = getComputedStyle(part);
  return opacity !== "0" && outlineStyle !== "none";
}

const CASES = CONTROLS.flatMap((entry) =>
  THEMES.map((theme) => ({ ...entry, theme })),
);

describe("the focus outline", () => {
  test.each(CASES)(
    "$name shows the outline of $theme once",
    {
      tags: ["keyboard-focus"],
    },
    async ({ control, outlined, theme }) => {
      applyTheme(theme);
      await render(control);
      await tabForward();
      const parts = focusedParts();

      await expect.poll(() => outlineOf(parts[outlined])).toBe(themeOutline());
      expect(Object.values(parts).filter(isOutlined)).toStrictEqual([
        parts[outlined],
      ]);
    },
  );
});
