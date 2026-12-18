import { Dialog } from "radix-ui";
import type { JSX } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { DialogSurface } from "@/client/shared/ui/dialog-surface.tsx";
import { named } from "../../../support/stable/named.ts";

const TITLE = "Tidy the grimoire";
const BODY = "Nothing to undo.";
// gap-8 from the caller, which overrides the surface's gap-3 (0.75rem).
const CALLER_ROW_GAP = "32px";
const SURFACE_ROW_GAP = "12px";

// An open dialog with the caller's className.
function shownDialog(className: string | undefined): JSX.Element {
  return (
    <Dialog.Root open={true}>
      <Dialog.Portal>
        <DialogSurface parts={Dialog} title={TITLE} className={className}>
          <p>{BODY}</p>
        </DialogSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

describe("a dialog surface's className", () => {
  test("a caller's class overrides the surface's built-in class", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(shownDialog("gap-8"));
    const surface = page.getByRole(...named("dialog", TITLE)).element();

    expect(getComputedStyle(surface).rowGap).toBe(CALLER_ROW_GAP);
  });

  test("the surface keeps its built-in classes beside a caller's", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(shownDialog("gap-8"));
    const surface = page.getByRole(...named("dialog", TITLE)).element();

    expect(getComputedStyle(surface).position).toBe("fixed");
  });

  test("the surface keeps its built-in spacing when a caller adds no class", {
    tags: ["visual-pointer"],
  }, async () => {
    await render(shownDialog(undefined));
    const surface = page.getByRole(...named("dialog", TITLE)).element();

    expect(getComputedStyle(surface).position).toBe("fixed");
    expect(getComputedStyle(surface).rowGap).toBe(SURFACE_ROW_GAP);
  });
});
