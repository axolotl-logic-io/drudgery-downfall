// Storybook's "Render tree" panel reads the components React rendered for a
// story and finds the shapes worth a human look
// (.storybook/component-tree/render-tree.ts).
import { createRef, type ReactNode, type RefObject } from "react";
import { describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import {
  type RenderNode,
  type RenderTreeReport,
  readRenderTree,
} from "../../../.storybook/component-tree/render-tree.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  Inner,
  Leaf,
  Middle,
  Outer,
  Top,
  Wrapper,
} from "./render-tree-test-kit.tsx";

const SETTINGS = { theme: "dark" } as const;

// The site's components; LibraryBox stands for anyone else's.
const SITE_IDS: ReadonlyMap<unknown, string> = new Map<unknown, string>([
  [Leaf, "src/leaf.tsx#Leaf"],
  [Middle, "src/middle.tsx#Middle"],
  [Top, "src/top.tsx#Top"],
  [Wrapper, "src/wrapper.tsx#Wrapper"],
  [Inner, "src/inner.tsx#Inner"],
  [Outer, "src/outer.tsx#Outer"],
]);

function componentIdOf(type: unknown): string | undefined {
  return SITE_IDS.get(type);
}

// Renders `content` followed by the template element the probe marks its
// place with, and reads the tree beside it.
async function readTree(content: ReactNode): Promise<RenderTreeReport> {
  const marker: RefObject<HTMLTemplateElement | null> = createRef();
  await render(
    <>
      {content}
      <template ref={marker} />
    </>,
  );
  requireTestCondition(marker.current !== null, "The marker did not render.");
  return readRenderTree(marker.current, componentIdOf);
}

interface Shape {
  readonly name: string;
  readonly kind: string;
  readonly children: readonly Shape[];
}

function shape(nodes: readonly RenderNode[]): Shape[] {
  return nodes.map((node) => ({
    name: node.name,
    kind: node.kind,
    children: shape(node.children),
  }));
}

describe("render tree", () => {
  test("nests the components rendered, with their ids and DOM counts", async () => {
    const report = await readTree(<Top settings={SETTINGS} />);

    expect(shape(report.nodes)).toStrictEqual([
      {
        name: "Top",
        kind: "component",
        children: [
          {
            name: "Middle",
            kind: "component",
            children: [{ name: "Leaf", kind: "component", children: [] }],
          },
        ],
      },
    ]);
    expect(report.nodes[0]).toMatchObject({
      componentId: "src/top.tsx#Top",
      domElements: 1,
    });
    expect(report).toMatchObject({ components: 3, deepest: 3 });
  });
});
