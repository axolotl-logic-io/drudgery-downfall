import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";

test("a flush problem panel draws no background behind its words", async () => {
  const { container } = await render(
    <ProblemPanel flush={true} heading="Try again" message="It failed." />,
  );
  const panel = container.firstElementChild;
  requireTestCondition(panel !== null, "The panel shows");

  expect(getComputedStyle(panel).backgroundImage).toBe("none");
});
