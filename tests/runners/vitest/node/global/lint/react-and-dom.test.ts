import { describe, expect, test } from "vitest";
import {
  checkLintSamples,
  type LintCase,
} from "#tests/runners/vitest/shared/lint-test-kit.ts";

const DOM_ASSERTION = "Assert on the DOM element";

const cases: readonly LintCase[] = [
  {
    name: "browser assertions find direct DOM reads",
    rules: ["browser-dom-assertions"],
    samples: {
      "tests/example/sample.tsx": [
        ['import { page } from "vitest/browser";'],
        ['expect(p.textContent).toBe("A");', DOM_ASSERTION],
        [
          'expect(svg?.getAttribute("aria-hidden")).toBe("true");',
          DOM_ASSERTION,
        ],
        ['expect(svg).toHaveAttribute("role", "img");'],
      ],
    },
  },
  {
    name: "checks context consumers and providers for React 19 APIs",
    rules: ["react-context-aliases"],
    samples: {
      "src/sample.tsx": [
        [
          'import { useContext as useTheme } from "react";',
          "Use React's use(Context)",
        ],
        [
          "const Provider = ThemeContext.Provider;",
          "Render the context directly",
        ],
        ["const theme = use(ThemeContext);"],
        ["const supplied = <ThemeContext value={theme} />;"],
      ],
    },
  },
];

describe("lint rules for React and the DOM", () => {
  test.for(cases)("$name", async (lintCase, { signal }) => {
    await expect(checkLintSamples(lintCase, signal)).resolves.toStrictEqual([]);
  });
});
