import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { named } from "#tests/shared/stable/named.ts";
import { DialogStepFoot, StepDialog } from "@/components/base/dialog-steps.tsx";

const BACK = "Back";
const CLOSE = "Close";

describe("a dialog with steps", () => {
  test("neither closes nor goes back while a step saves", async () => {
    const goBack = vi.fn<() => void>();
    function dialog(isSaving: boolean): JSX.Element {
      return (
        <StepDialog
          back={{ label: BACK, run: goBack }}
          closeDisabled={isSaving}
          closeLabel={CLOSE}
          current={1}
          label="Steps"
          open={true}
          steps={["Kind", "Name"]}
          title="New passage"
        >
          <DialogStepFoot />
        </StepDialog>
      );
    }
    const screen = await render(dialog(true));

    await expect
      .element(page.getByRole(...named("button", BACK)))
      .toBeDisabled();
    await expect
      .element(page.getByRole(...named("button", CLOSE)))
      .toBeDisabled();

    await screen.rerender(dialog(false));
    await page.getByRole(...named("button", BACK)).click();

    expect(goBack).toHaveBeenCalledTimes(1);
  });
});
