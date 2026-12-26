import { type JSX, type SyntheticEvent, useState } from "react";
import { FORM_LABELS } from "#tests/runners/vitest/browser/features/analytics/usage-test-kit.ts";
import { UsageTracking } from "@/components/features/analytics/usage-tracking.tsx";

function keepPage(event: SyntheticEvent): void {
  event.preventDefault();
}

// Closing it takes the form away, or only hides it, as Next does with a page
// that someone left.
function ClosingForm({
  staysMounted = false,
}: {
  readonly staysMounted?: boolean;
}): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(true);
  function closeForm(): void {
    setIsOpen(false);
  }
  return (
    <>
      <UsageTracking />
      {isOpen === true || staysMounted === true ? (
        <form hidden={isOpen === false} onSubmit={keepPage}>
          <input aria-label={FORM_LABELS.note} />
          <input aria-label={FORM_LABELS.search} type="search" />
          <button type="submit">{FORM_LABELS.save}</button>
        </form>
      ) : null}
      <button type="button" onClick={closeForm}>
        {FORM_LABELS.close}
      </button>
    </>
  );
}

export { ClosingForm };
