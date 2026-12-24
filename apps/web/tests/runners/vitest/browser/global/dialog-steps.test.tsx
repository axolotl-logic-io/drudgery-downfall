import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { DialogStepFoot, StepDialog } from "@/components/base/dialog-steps.tsx";
import { named } from "../../../../shared/stable/named.ts";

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
          trigger={null}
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
