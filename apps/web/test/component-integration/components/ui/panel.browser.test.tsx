import { createRef } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { named } from "../../../support/stable/named.ts";

const BODY = "Passage notes";
const LABEL = "Notes panel";

describe("a panel", {
  tags: ["discoverability"],
}, () => {
  test("hands its ref to the element it renders", async () => {
    const ref = createRef<HTMLDivElement>();
    await render(<Panel ref={ref}>{BODY}</Panel>);

    expect(ref.current?.textContent).toBe(BODY);
  });

  test("renders as a labelled section when asked", async () => {
    await render(
      <Panel as="section" aria-label={LABEL}>
        {BODY}
      </Panel>,
    );

    expect(
      page.getByRole(...named("region", LABEL)).element().textContent,
    ).toBe(BODY);
  });
});
