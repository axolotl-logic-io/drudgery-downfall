import {
  type JSX,
  type MouseEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import { Button } from "@/client/shared/ui/button.tsx";
import { SearchField } from "@/client/shared/ui/search-field.tsx";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import type {
  AuditedComponent,
  AuditFinding,
  ComponentAudit,
  DoctorDiagnostic,
  FindingKind,
} from "../../.storybook/component-tree/component-audit.ts";

// The component audit, for review in Storybook: the findings to look at,
// and the tree of components each route renders.

const PERCENT = 100;

const FINDING_LABELS: Readonly<Record<FindingKind, string>> = {
  unrendered: "Unused",
  "story-only": "Only in stories",
  "pass-through": "Pass-through wrapper",
  "prop-chain": "Prop passed down",
  "near-duplicate": "Near-duplicate",
  "same-name": "Same name",
  "deep-markup": "Deep markup",
  large: "Large",
  "many-props": "Many props",
  "react-doctor": "React Doctor",
};

const COPY = {
  title: "Component audit",
  summary: (components: number, findings: number): string =>
    `${components} components in src/, with ${findings} findings to review.`,
  doctorSkipped: (reason: string): string =>
    `React Doctor's findings are missing. ${reason}`,
  findings: "Findings",
  all: "All",
  option: (label: string, count: number): string => `${label} (${count})`,
  location: (file: string, line: number): string => `${file}:${line}`,
  diagnostic: (diagnostic: DoctorDiagnostic): string =>
    `${diagnostic.file}:${diagnostic.line} ${diagnostic.rule}: ${diagnostic.message}`,
  filter: "Filter by component or file",
  component: "Component",
  finding: "Finding",
  story: "Story",
  openStory: "Open story",
  noFindings: "No findings match.",
  tree: "Routes and what they render",
  treeIntro:
    "Each route's component, and the site components it renders. Open a component to see what it renders in turn.",
  cycle: "(renders itself further up)",
  renderedBy: (count: number): string => `rendered by ${count}`,
  libraries: (names: readonly string[]): string => `also ${names.join(", ")}`,
  otherDoctor: "React Doctor findings outside components",
  limits: "Limits",
  limitLines: (limits: ComponentAudit["limits"]): string[] => [
    `Deep markup: more than ${limits.jsxDepth} nested elements.`,
    `Large: more than ${limits.jsxElements} elements.`,
    `Many props: more than ${limits.props} props.`,
    `Prop passed down: unchanged through ${limits.propChain} or more components.`,
    `Near-duplicate: ${Math.round(limits.similarity * PERCENT)}% alike in markup, comparing components with ${limits.similarElements} or more elements.`,
  ],
} as const;

const STORY_INDEX = z.object({
  entries: z.record(
    z.string(),
    z.object({ id: z.string(), importPath: z.string(), type: z.string() }),
  ),
});

const RELATIVE_PREFIX = /^\.\//u;
const FINDING_KINDS = Object.keys(FINDING_LABELS).filter(
  (kind): kind is FindingKind => kind in FINDING_LABELS,
);

// The first story of each story file, from Storybook's index, so the page
// can link a component to its stories.
function useStoryIds(): ReadonlyMap<string, string> {
  const [ids, setIds] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    const controller = new AbortController();
    fetch("./index.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          // Without the index the page still works, without story links.
          return { entries: {} };
        }
        return STORY_INDEX.parse(await response.json());
      })
      .then((index) => {
        const found = new Map<string, string>();
        for (const entry of Object.values(index.entries)) {
          const file = entry.importPath.replace(RELATIVE_PREFIX, "");
          if (entry.type === "story" && !found.has(file)) {
            found.set(file, entry.id);
          }
        }
        setIds(found);
      })
      .catch(() => {
        // Without the index the page still works, without story links.
      });
    return (): void => {
      controller.abort();
    };
  }, []);
  return ids;
}

function StoryLink({
  component,
  storyIds,
}: {
  readonly component: AuditedComponent;
  readonly storyIds: ReadonlyMap<string, string>;
}): JSX.Element | null {
  const [file] = component.storyFiles;
  if (file === undefined) {
    return null;
  }
  const id = storyIds.get(file);
  if (id === undefined) {
    return null;
  }
  return (
    <a
      className="text-primary underline"
      href={`./?path=/story/${id}`}
      target="_top"
    >
      {COPY.openStory}
    </a>
  );
}

interface FindingRow {
  readonly component: AuditedComponent;
  readonly finding: AuditFinding;
}

function FindingsTable({
  rows,
  storyIds,
}: {
  readonly rows: readonly FindingRow[];
  readonly storyIds: ReadonlyMap<string, string>;
}): JSX.Element {
  if (rows.length === 0) {
    return <Notice variant="plain">{COPY.noFindings}</Notice>;
  }
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-line border-b text-start">
          <th className="py-1.5 pe-3 text-start" scope="col">
            {COPY.component}
          </th>
          <th className="py-1.5 pe-3 text-start" scope="col">
            {COPY.finding}
          </th>
          <th className="py-1.5 text-start" scope="col">
            {COPY.story}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ component, finding }) => (
          <tr
            className="border-line/50 border-b align-top"
            key={`${component.id}:${finding.kind}:${finding.message}`}
          >
            <td className="py-1.5 pe-3">
              <span className="font-semibold">{component.name}</span>
              <br />
              <span className="text-muted text-xs">
                {COPY.location(component.file, component.line)}
              </span>
            </td>
            <td className="py-1.5 pe-3">
              <span className="text-muted text-xs">
                {FINDING_LABELS[finding.kind]}
              </span>
              <br />
              {finding.message}
            </td>
            <td className="py-1.5">
              <StoryLink component={component} storyIds={storyIds} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TreeNode({
  component,
  byId,
  ancestors,
  storyIds,
}: {
  readonly component: AuditedComponent;
  readonly byId: ReadonlyMap<string, AuditedComponent>;
  readonly ancestors: ReadonlySet<string>;
  readonly storyIds: ReadonlyMap<string, string>;
}): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const toggle = useCallback(
    (event: SyntheticEvent<HTMLDetailsElement>): void => {
      setOpen(event.currentTarget.open);
    },
    [],
  );
  const children = component.renders.flatMap((id) => {
    const child = byId.get(id);
    if (child === undefined) {
      return [];
    }
    return [child];
  });
  const label = (
    <>
      <span className="font-semibold">{component.name}</span>{" "}
      <span className="text-muted text-xs">{component.file}</span>{" "}
      {component.findings.map((finding) => (
        <span
          className="me-1 rounded-control border border-line px-1 text-xs"
          key={`${finding.kind}:${finding.message}`}
          title={finding.message}
        >
          {FINDING_LABELS[finding.kind]}
        </span>
      ))}
      {component.renderedBy.length > 1 && (
        <span className="text-muted text-xs">
          {COPY.renderedBy(component.renderedBy.length)}
        </span>
      )}{" "}
      {component.libraries.length > 0 && (
        <span className="text-muted text-xs">
          {COPY.libraries(component.libraries)}
        </span>
      )}{" "}
      <StoryLink component={component} storyIds={storyIds} />
    </>
  );
  if (ancestors.has(component.id)) {
    return (
      <li>
        {label} <span className="text-muted text-xs">{COPY.cycle}</span>
      </li>
    );
  }
  if (children.length === 0) {
    return <li className="ps-4">{label}</li>;
  }
  // Render what a component renders only once it is open, since the
  // routes' trees together are large.
  let list: JSX.Element | null = null;
  if (open) {
    const below = new Set(ancestors).add(component.id);
    list = (
      <ul className="ms-4 border-line/50 border-s ps-2">
        {children.map((child) => (
          <TreeNode
            ancestors={below}
            byId={byId}
            component={child}
            key={child.id}
            storyIds={storyIds}
          />
        ))}
      </ul>
    );
  }
  return (
    <li>
      <details onToggle={toggle}>
        <summary>{label}</summary>
        {list}
      </details>
    </li>
  );
}

function matches(component: AuditedComponent, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return (
    needle === "" ||
    component.name.toLowerCase().includes(needle) ||
    component.file.toLowerCase().includes(needle)
  );
}

function ComponentAuditPage({
  audit,
}: {
  readonly audit: ComponentAudit;
}): JSX.Element {
  const [kind, setKind] = useState<FindingKind | undefined>(undefined);
  const [query, setQuery] = useState("");
  const storyIds = useStoryIds();
  const headingId = useId();
  // The filter buttons name their kind in data-kind; "All" names none.
  const chooseKind = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { kind: chosen } = event.currentTarget.dataset;
      setKind(FINDING_KINDS.find((option) => option === chosen));
    },
    [],
  );
  const byId = useMemo(
    () =>
      new Map(audit.components.map((component) => [component.id, component])),
    [audit],
  );
  const allRows = audit.components.flatMap((component) =>
    component.findings.map((finding) => ({ component, finding })),
  );
  const rows = allRows.filter(
    (row) =>
      (kind === undefined || row.finding.kind === kind) &&
      matches(row.component, query),
  );
  const entries = audit.components.filter(
    (component) => component.entry && matches(component, query),
  );
  return (
    <div className="grid gap-4 p-4 text-foreground">
      <header className="grid gap-1">
        <h1 className="font-semibold text-xl">{COPY.title}</h1>
        <p className="text-muted">
          {COPY.summary(audit.components.length, allRows.length)}
        </p>
        {!audit.doctor.ran && (
          <Notice>{COPY.doctorSkipped(audit.doctor.reason)}</Notice>
        )}
      </header>
      <SearchField label={COPY.filter} onValueChange={setQuery} value={query} />
      <Card aria-labelledby={`${headingId}-findings`} className="grid gap-3">
        <h2 className="font-semibold" id={`${headingId}-findings`}>
          {COPY.findings}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={chooseKind}
            pressed={kind === undefined}
            size="sm"
            variant="secondary"
          >
            {COPY.option(COPY.all, allRows.length)}
          </Button>
          {FINDING_KINDS.map((option) => {
            const count = allRows.filter(
              (row) => row.finding.kind === option,
            ).length;
            if (count === 0) {
              return null;
            }
            return (
              <Button
                data-kind={option}
                key={option}
                onClick={chooseKind}
                pressed={kind === option}
                size="sm"
                variant="secondary"
              >
                {COPY.option(FINDING_LABELS[option], count)}
              </Button>
            );
          })}
        </div>
        <FindingsTable rows={rows} storyIds={storyIds} />
      </Card>
      {audit.doctor.ran && audit.doctor.unattached.length > 0 && (
        <Card aria-labelledby={`${headingId}-doctor`} className="grid gap-2">
          <h2 className="font-semibold" id={`${headingId}-doctor`}>
            {COPY.otherDoctor}
          </h2>
          <ul className="grid gap-1 text-sm">
            {audit.doctor.unattached.map((diagnostic) => (
              <li
                key={`${diagnostic.file}:${diagnostic.line}:${diagnostic.rule}`}
              >
                {COPY.diagnostic(diagnostic)}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card aria-labelledby={`${headingId}-tree`} className="grid gap-2">
        <h2 className="font-semibold" id={`${headingId}-tree`}>
          {COPY.tree}
        </h2>
        <p className="text-muted text-sm">{COPY.treeIntro}</p>
        <ul className="grid gap-1 text-sm">
          {entries.map((component) => (
            <TreeNode
              ancestors={new Set()}
              byId={byId}
              component={component}
              key={component.id}
              storyIds={storyIds}
            />
          ))}
        </ul>
      </Card>
      <Card aria-labelledby={`${headingId}-limits`} className="grid gap-2">
        <h2 className="font-semibold" id={`${headingId}-limits`}>
          {COPY.limits}
        </h2>
        <ul className="grid list-disc gap-1 ps-5 text-sm">
          {COPY.limitLines(audit.limits).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export { ComponentAuditPage };
