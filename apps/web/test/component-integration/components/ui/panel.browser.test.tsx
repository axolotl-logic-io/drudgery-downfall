import { createRef } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { named } from "../../../support/stable/named.ts";

const BODY = "Passage notes";
const LABEL = "Notes panel";

describe("a panel", () => {
  test("hands its ref to the element it renders", {
    tags: ["discoverability"],
  }, async () => {
    const ref = createRef<HTMLDivElement>();
    await render(<Panel ref={ref}>{BODY}</Panel>);

    expect(ref.current).toBe(page.getByText(BODY).element());
  });

  test("renders as a labelled section when asked", {
    tags: ["discoverability"],
  }, async () => {
    await render(
      <Panel as="section" aria-label={LABEL}>
        {BODY}
      </Panel>,
    );

    await expect
      .element(page.getByRole(...named("region", LABEL)))
      .toHaveTextContent(BODY);
  });
});
