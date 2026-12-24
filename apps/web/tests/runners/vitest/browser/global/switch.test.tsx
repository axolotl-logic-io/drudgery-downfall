import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Switch } from "@/components/base/switch.tsx";
import { named } from "../../../../shared/stable/named.ts";

const LABEL = "Show seconds";

function noop(): void {
  // This test only looks at the switch.
}

test("an unchecked switch shows its knob on the field background", async () => {
  await render(
    <>
      <Switch aria-label={LABEL} checked={false} onChange={noop} />
      <div className="bg-field" data-testid="field" />
    </>,
  );
  const field = getComputedStyle(page.getByTestId("field").element());
  const control = getComputedStyle(
    page.getByRole(...named("switch", LABEL)).element(),
  );

  expect(control.backgroundColor).toBe(field.backgroundColor);
  expect(control.backgroundImage).toContain("radial-gradient");
});
