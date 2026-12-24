import { createRef, type JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { OutlineDock } from "@/components/features/essays/outline-controls.tsx";
import { ParagraphDock } from "@/components/features/essays/paragraph-dock.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
import {
  grimoireIdFixture,
  passageIdFixture,
} from "../../../../support/id-fixtures.ts";
import {
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  setViewport,
} from "../../../../support/stable/browser.ts";
import { named } from "../../../../support/stable/named.ts";

const ADDRESS = {
  grimoireId: grimoireIdFixture(),
  essayId: passageIdFixture(),
};

const DOCKS: readonly {
  readonly label: string;
  readonly actions: readonly string[];
  readonly dock: JSX.Element;
}[] = [
  {
    label: COPY.dock,
    actions: [COPY.write, COPY.paragraph, COPY.section],
    dock: (
      <OutlineDock
        address={ADDRESS}
        nodes={[]}
        after={undefined}
        sectionRef={createRef()}
        busy={false}
        onAddSection={vi.fn<() => void>()}
      />
    ),
  },
  {
    label: COPY.paragraphDock,
    actions: [COPY.previous, COPY.context, COPY.cite, COPY.next],
    dock: (
      <ParagraphDock
        busy={false}
        context={{
          previous: undefined,
          next: undefined,
          before: [],
          after: [],
          contextMode: "none",
          contextOpen: false,
          setContextOpen: vi.fn<() => void>(),
          selectContext: vi.fn<() => void>(),
        }}
        onMovePrevious={vi.fn<() => void>()}
        onMoveNext={vi.fn<() => void>()}
        onOpenPicker={vi.fn<() => void>()}
      />
    ),
  },
];

// The direction each of the dock's actions lays out its icon and words in.
function actionLayouts(label: string): Record<string, string> {
  const [, ...actions] = page
    .getByRole(...named("group", label))
    .element().children;
  return Object.fromEntries(
    actions.map((action) => [
      action.textContent,
      getComputedStyle(action).flexDirection,
    ]),
  );
}

describe("essay docks", () => {
  test.each(DOCKS)(
    "$label: every action stacks its icon over its words on a phone only",
    async ({ label, actions, dock }) => {
      await setViewport(PHONE_VIEWPORT);
      try {
        await render(dock);

        expect(actionLayouts(label)).toStrictEqual(
          Object.fromEntries(actions.map((name) => [name, "column"])),
        );
      } finally {
        await setViewport(LAPTOP_VIEWPORT);
      }

      expect(actionLayouts(label)).toStrictEqual(
        Object.fromEntries(actions.map((name) => [name, "row"])),
      );
    },
  );
});
