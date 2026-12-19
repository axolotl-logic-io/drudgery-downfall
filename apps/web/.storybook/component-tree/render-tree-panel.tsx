/** @jsxRuntime automatic */
// Storybook bundles manager code with the classic JSX transform, which needs
// a React global the manager does not have; this pragma tells its bundler
// (esbuild) to use the automatic runtime instead.

import {
  type ChangeEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from "react";
import { STORY_CHANGED } from "storybook/internal/core-events";
import { useChannel } from "storybook/manager-api";
import { styled } from "storybook/theming/emotion";
import { z } from "zod";
import {
  RENDER_TREE_EVENT,
  RENDER_TREE_REQUEST,
} from "./render-tree-events.ts";

// Storybook's "Render tree" panel: what the current story rendered, from
// the render tree probe, with the findings in it.

// Show this many levels of the tree open at first.
const OPEN_LEVELS = 4;
const ID_SEPARATOR = "#";

const COPY = {
  waiting: "Open a story to see the components it renders.",
  summary: (components: number, deepest: number): string =>
    `${components} of the site's components; at most ${deepest} nested on one path.`,
  showLibraries: "Show library components and their contexts",
  findings: "Findings",
  noFindings: "No findings in this story.",
  tree: "Rendered components",
  library: "library",
  provider: "context",
  domElements: (count: number): string => `${count} DOM`,
  flagged: "flagged",
  highlight: "Highlight in tree",
  clear: "Clear highlight",
} as const;

const NODE_KIND = z.enum(["component", "library", "provider"]);

interface ParsedNode {
  readonly key: string;
  readonly name: string;
  readonly kind: z.infer<typeof NODE_KIND>;
  readonly componentId?: string | undefined;
  readonly siteOwned: boolean;
  readonly domElements: number;
  readonly children: readonly ParsedNode[];
}

const RENDER_NODE: z.ZodType<ParsedNode> = z.object({
  key: z.string(),
  name: z.string(),
  kind: NODE_KIND,
  componentId: z.string().optional(),
  siteOwned: z.boolean(),
  domElements: z.number(),
  get children(): z.ZodArray<z.ZodType<ParsedNode>> {
    return z.array(RENDER_NODE);
  },
});

const REPORT = z.object({
  nodes: z.array(RENDER_NODE),
  findings: z.array(
    z.object({
      kind: z.string(),
      message: z.string(),
      nodeKeys: z.array(z.string()),
    }),
  ),
  components: z.number(),
  deepest: z.number(),
});

type Report = z.infer<typeof REPORT>;

const Section = styled.section(({ theme }) => ({
  padding: "12px 16px",
  fontSize: theme.typography.size.s2,
  lineHeight: 1.5,
}));

const Heading = styled.h2(({ theme }) => ({
  fontSize: theme.typography.size.s2,
  fontWeight: theme.typography.weight.bold,
  margin: "12px 0 4px",
}));

const Tree = styled.ul({
  listStyle: "none",
  margin: 0,
  paddingInlineStart: 16,
});

const Muted = styled.span(({ theme }) => ({
  color: theme.fgColor.muted,
  marginInlineStart: 8,
}));

const Name = styled.span<{
  readonly flagged: boolean;
  readonly site: boolean;
}>(({ theme, flagged, site }) => {
  let fontWeight: number | string = "normal";
  if (site) {
    fontWeight = theme.typography.weight.bold;
  }
  let background = "transparent";
  let color = "inherit";
  if (flagged) {
    background = theme.background.warning;
    color = theme.color.warningText;
  }
  return { fontWeight, background, color };
});

function visibleNodes(
  nodes: readonly ParsedNode[],
  showLibraries: boolean,
): ParsedNode[] {
  return nodes.flatMap((node) => {
    const children = visibleNodes(node.children, showLibraries);
    const hidden =
      node.kind === "library" || (node.kind === "provider" && !node.siteOwned);
    if (hidden && !showLibraries) {
      return children;
    }
    return [{ ...node, children }];
  });
}

function fileOf(componentId: string | undefined): string | undefined {
  if (componentId === undefined) {
    return undefined;
  }
  return componentId.slice(0, componentId.lastIndexOf(ID_SEPARATOR));
}

function NodeLabel({
  node,
  flagged,
}: {
  readonly node: ParsedNode;
  readonly flagged: boolean;
}): ReactNode {
  let kind: string | undefined;
  if (node.kind === "library") {
    kind = COPY.library;
  } else if (node.kind === "provider") {
    kind = COPY.provider;
  }
  let note: string | undefined;
  if (flagged) {
    note = COPY.flagged;
  }
  return (
    <>
      <Name flagged={flagged} site={node.kind === "component"}>
        {node.name}
      </Name>
      {kind !== undefined && <Muted>{kind}</Muted>}
      {node.domElements > 0 && (
        <Muted>{COPY.domElements(node.domElements)}</Muted>
      )}
      {fileOf(node.componentId) !== undefined && (
        <Muted>{fileOf(node.componentId)}</Muted>
      )}
      {note !== undefined && <Muted>{note}</Muted>}
    </>
  );
}

function TreeLevel({
  nodes,
  flagged,
  level,
}: {
  readonly nodes: readonly ParsedNode[];
  readonly flagged: ReadonlySet<string>;
  readonly level: number;
}): ReactNode {
  return (
    <Tree>
      {nodes.map((node) => (
        <li key={node.key}>
          {node.children.length === 0 && (
            <NodeLabel node={node} flagged={flagged.has(node.key)} />
          )}
          {node.children.length > 0 && (
            <details open={level < OPEN_LEVELS}>
              <summary>
                <NodeLabel node={node} flagged={flagged.has(node.key)} />
              </summary>
              <TreeLevel
                nodes={node.children}
                flagged={flagged}
                level={level + 1}
              />
            </details>
          )}
        </li>
      ))}
    </Tree>
  );
}

function Findings({
  report,
  highlighted,
  onToggle,
}: {
  readonly report: Report;
  readonly highlighted: number | undefined;
  // Called from a finding's button, whose data-finding is its index.
  readonly onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
}): ReactNode {
  if (report.findings.length === 0) {
    return <p>{COPY.noFindings}</p>;
  }
  return (
    <ul>
      {report.findings.map((finding, index) => {
        let action: string = COPY.highlight;
        if (highlighted === index) {
          action = COPY.clear;
        }
        return (
          <li key={`${finding.kind}:${finding.nodeKeys.join(",")}`}>
            {finding.message}{" "}
            <button type="button" data-finding={index} onClick={onToggle}>
              {action}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function RenderTreePanel(): ReactNode {
  const [report, setReport] = useState<Report | undefined>(undefined);
  const [showLibraries, setShowLibraries] = useState(false);
  const [highlighted, setHighlighted] = useState<number | undefined>(undefined);
  const toggleHighlight = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { finding } = event.currentTarget.dataset;
      const index = Number(finding);
      setHighlighted((current) => {
        if (current === index) {
          return;
        }
        return index;
      });
    },
    [],
  );
  const toggleLibraries = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setShowLibraries(event.target.checked);
    },
    [],
  );
  const emit = useChannel({
    [RENDER_TREE_EVENT]: (payload: unknown): void => {
      const parsed = REPORT.safeParse(payload);
      if (parsed.success) {
        setReport(parsed.data);
      }
    },
    [STORY_CHANGED]: (): void => {
      setReport(undefined);
      setHighlighted(undefined);
    },
  });
  useEffect(() => {
    emit(RENDER_TREE_REQUEST);
  }, [emit]);
  if (report === undefined) {
    return (
      <Section>
        <p>{COPY.waiting}</p>
      </Section>
    );
  }
  let flagged = new Set<string>();
  if (highlighted !== undefined) {
    flagged = new Set(report.findings[highlighted]?.nodeKeys ?? []);
  }
  return (
    <Section>
      <p>{COPY.summary(report.components, report.deepest)}</p>
      <Heading>{COPY.findings}</Heading>
      <Findings
        report={report}
        highlighted={highlighted}
        onToggle={toggleHighlight}
      />
      <Heading>{COPY.tree}</Heading>
      <label>
        <input
          type="checkbox"
          checked={showLibraries}
          onChange={toggleLibraries}
        />{" "}
        {COPY.showLibraries}
      </label>
      <TreeLevel
        nodes={visibleNodes(report.nodes, showLibraries)}
        flagged={flagged}
        level={0}
      />
    </Section>
  );
}

export { RenderTreePanel };
