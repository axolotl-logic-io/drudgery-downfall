import {
  type ComponentSource,
  componentId,
  type FileModel,
  modelFile,
  type NameRef,
  nameOf,
  type SourceText,
} from "./component-source.ts";
import { type Resolved, Resolver } from "./module-resolver.ts";

// Audits the site's React components from their source: which components
// render which, and the shapes in that graph that are worth a human look.
// It reads source text only, so it can run in Node (the Storybook plugin)
// and in tests without a file system.

// The thresholds for the size findings and the duplicate comparison.
const AUDIT_LIMITS = {
  // Markup nested deeper than this many elements in one component.
  jsxDepth: 8,
  // More elements than this in one component.
  jsxElements: 30,
  // More props than this.
  props: 10,
  // A value passed unchanged through at least this many components.
  propChain: 4,
  // Components at least this alike in markup are near-duplicates.
  similarity: 0.85,
  // Only components with at least this many elements are compared.
  similarElements: 8,
} as const;

const PERCENT = 100;
const ROUTE_DIRECTORY = "src/app/";
const SCRIPT_EXTENSION = /\.(?:tsx?|mts)$/u;
const KEY_SEPARATOR = "#";

type FindingKind =
  | "unrendered"
  | "story-only"
  | "pass-through"
  | "prop-chain"
  | "near-duplicate"
  | "same-name"
  | "deep-markup"
  | "large"
  | "many-props"
  | "react-doctor";

interface AuditFinding {
  readonly kind: FindingKind;
  readonly message: string;
  // Other components the finding names.
  readonly related: readonly string[];
}

interface AuditedComponent {
  // The file and the component's name, as `src/path/file.tsx#Name`.
  readonly id: string;
  readonly name: string;
  readonly file: string;
  readonly line: number;
  // Next.js renders it: the default export of a file under src/app/.
  readonly entry: boolean;
  // Project components it renders, by id.
  readonly renders: readonly string[];
  // Library components it renders, as written, such as `Dialog.Close`.
  readonly libraries: readonly string[];
  // Project components that render it, by id.
  readonly renderedBy: readonly string[];
  // Story files that render or name it.
  readonly storyFiles: readonly string[];
  readonly props: number;
  readonly elements: number;
  readonly depth: number;
  readonly findings: readonly AuditFinding[];
}

interface DoctorDiagnostic {
  readonly file: string;
  readonly line: number;
  readonly rule: string;
  readonly message: string;
}

type DoctorReport =
  | { readonly ran: true; readonly diagnostics: readonly DoctorDiagnostic[] }
  | { readonly ran: false; readonly reason: string };

interface ComponentAudit {
  readonly components: readonly AuditedComponent[];
  readonly doctor:
    | {
        readonly ran: true;
        // Diagnostics outside any component's declaration.
        readonly unattached: readonly DoctorDiagnostic[];
      }
    | { readonly ran: false; readonly reason: string };
  readonly limits: typeof AUDIT_LIMITS;
}

// The graph after resolution: each component's edges and its source facts.
interface Node {
  readonly id: string;
  readonly file: FileModel;
  readonly source: ComponentSource;
  readonly renders: Set<string>;
  readonly libraries: Set<string>;
  readonly references: Set<string>;
  readonly renderedBy: Set<string>;
  readonly referencedBy: Set<string>;
  readonly storyFiles: Set<string>;
  readonly forwards: { prop: string; to: string; as: string }[];
  readonly findings: AuditFinding[];
}

function buildGraph(files: ReadonlyMap<string, FileModel>): Map<string, Node> {
  const resolver = new Resolver(files);
  const nodes = new Map<string, Node>();
  for (const file of files.values()) {
    for (const [name, source] of file.components) {
      const id = componentId(file.path, name);
      nodes.set(id, {
        id,
        file,
        source,
        renders: new Set(),
        libraries: new Set(),
        references: new Set(),
        renderedBy: new Set(),
        referencedBy: new Set(),
        storyFiles: new Set(),
        forwards: [],
        findings: [],
      });
    }
  }
  for (const node of nodes.values()) {
    linkComponent(node, nodes, resolver);
  }
  for (const file of files.values()) {
    const targets = [...file.fileTags, ...file.fileValues]
      .map((ref) => resolver.resolve(file, ref))
      .filter((resolved) => resolved?.kind === "project")
      .map((resolved) => nodes.get(resolved.id))
      .filter((target) => target !== undefined);
    for (const target of targets) {
      if (file.story) {
        target.storyFiles.add(file.path);
      } else if (file.path !== target.file.path) {
        target.referencedBy.add(file.path);
      }
    }
  }
  return nodes;
}

function linkComponent(
  node: Node,
  nodes: Map<string, Node>,
  resolver: Resolver,
): void {
  const { file, source } = node;
  for (const tag of source.tags) {
    const resolved = resolver.resolve(file, tag);
    if (resolved?.kind === "library") {
      node.libraries.add(resolved.text);
    }
    if (resolved?.kind === "project" && resolved.id !== node.id) {
      node.renders.add(resolved.id);
      nodes.get(resolved.id)?.renderedBy.add(node.id);
    }
  }
  for (const value of source.values) {
    const resolved = resolver.resolve(file, value);
    if (resolved?.kind === "project" && resolved.id !== node.id) {
      node.references.add(resolved.id);
      nodes.get(resolved.id)?.referencedBy.add(node.id);
    }
  }
  for (const forward of source.forwards) {
    const resolved = resolver.resolve(file, forward.to);
    if (resolved?.kind === "project") {
      node.forwards.push({
        prop: forward.prop,
        to: resolved.id,
        as: forward.as,
      });
    }
  }
}

function isEntry(node: Node): boolean {
  return (
    node.source.declaration.isDefault &&
    node.file.path.startsWith(ROUTE_DIRECTORY)
  );
}

function findUsage(node: Node): void {
  if (isEntry(node) || node.renderedBy.size > 0 || node.referencedBy.size > 0) {
    return;
  }
  if (node.storyFiles.size > 0) {
    node.findings.push({
      kind: "story-only",
      message: "Only stories render this component; nothing in src/ uses it.",
      related: [],
    });
    return;
  }
  node.findings.push({
    kind: "unrendered",
    message: "Nothing in src/ or the stories renders or names this component.",
    related: [],
  });
}

function findPassThrough(
  node: Node,
  resolver: (ref: NameRef) => Resolved | undefined,
): void {
  const target = node.source.passThrough;
  // Next.js needs a route file's component even when it only wraps another.
  if (target === undefined || isEntry(node)) {
    return;
  }
  const resolved = resolver(target);
  let related: string[] = [];
  if (resolved?.kind === "project") {
    related = [resolved.id];
  }
  node.findings.push({
    kind: "pass-through",
    message: `Renders only <${target.text}> and passes it nothing but its own props. Callers could render <${target.text}> directly.`,
    related,
  });
}

function findSize(node: Node): void {
  const { source } = node;
  if (source.depth > AUDIT_LIMITS.jsxDepth) {
    node.findings.push({
      kind: "deep-markup",
      message: `Nests its markup ${source.depth} elements deep (limit ${AUDIT_LIMITS.jsxDepth}).`,
      related: [],
    });
  }
  if (source.elements > AUDIT_LIMITS.jsxElements) {
    node.findings.push({
      kind: "large",
      message: `Renders ${source.elements} elements itself (limit ${AUDIT_LIMITS.jsxElements}).`,
      related: [],
    });
  }
  if (source.props > AUDIT_LIMITS.props) {
    node.findings.push({
      kind: "many-props",
      message: `Takes ${source.props} props (limit ${AUDIT_LIMITS.props}).`,
      related: [],
    });
  }
}

function forwardKey(id: string, prop: string): string {
  return `${id}${KEY_SEPARATOR}${prop}`;
}

interface ChainLink {
  readonly id: string;
  readonly prop: string;
}

// The longest path a prop takes unchanged from a component down the graph.
function longestChain(
  nodes: Map<string, Node>,
  link: ChainLink,
  seen: ReadonlySet<string>,
): ChainLink[] {
  const node = nodes.get(link.id);
  let best: ChainLink[] = [];
  const onward = (node?.forwards ?? []).filter(
    (forward) =>
      forward.prop === link.prop &&
      !seen.has(forwardKey(forward.to, forward.as)),
  );
  for (const forward of onward) {
    const key = forwardKey(forward.to, forward.as);
    const chain = longestChain(
      nodes,
      { id: forward.to, prop: forward.as },
      new Set([...seen, key]),
    );
    if (chain.length > best.length) {
      best = chain;
    }
  }
  return [link, ...best];
}

function findPropChains(nodes: Map<string, Node>): void {
  const forwardedInto = new Set<string>();
  for (const node of nodes.values()) {
    for (const forward of node.forwards) {
      forwardedInto.add(forwardKey(forward.to, forward.as));
    }
  }
  for (const node of nodes.values()) {
    // A chain starts at a prop no other component forwards into.
    const heads = new Set(
      node.forwards
        .map((forward) => forward.prop)
        .filter((prop) => !forwardedInto.has(forwardKey(node.id, prop))),
    );
    const chains = [...heads]
      .map((prop) => ({
        prop,
        chain: longestChain(
          nodes,
          { id: node.id, prop },
          new Set([forwardKey(node.id, prop)]),
        ),
      }))
      .filter(({ chain }) => chain.length >= AUDIT_LIMITS.propChain);
    for (const { prop, chain } of chains) {
      const path = chain
        .map((link) => `${nameOf(link.id)}.${link.prop}`)
        .join(" → ");
      node.findings.push({
        kind: "prop-chain",
        message: `Passes \`${prop}\` unchanged through ${chain.length} components: ${path}.`,
        related: chain.slice(1).map((link) => link.id),
      });
    }
  }
}

function similarity(a: Map<string, number>, b: Map<string, number>): number {
  let shared = 0;
  let total = 0;
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(key) ?? 0;
    const right = b.get(key) ?? 0;
    shared += Math.min(left, right);
    total += Math.max(left, right);
  }
  if (total === 0) {
    return 0;
  }
  return shared / total;
}

function findDuplicates(nodes: Map<string, Node>): void {
  const compared = [...nodes.values()].filter(
    (node) => node.source.elements >= AUDIT_LIMITS.similarElements,
  );
  for (const [index, left] of compared.entries()) {
    const alike = compared
      .slice(index + 1)
      .map((right) => ({
        right,
        score: similarity(left.source.shingles, right.source.shingles),
      }))
      .filter(({ score }) => score >= AUDIT_LIMITS.similarity);
    for (const { right, score } of alike) {
      const percent = Math.round(score * PERCENT);
      for (const [node, other] of [
        [left, right],
        [right, left],
      ] as const) {
        node.findings.push({
          kind: "near-duplicate",
          message: `Its markup is ${percent}% like <${other.source.declaration.name}> in ${other.file.path}.`,
          related: [other.id],
        });
      }
    }
  }
}

function findSameNames(nodes: Map<string, Node>): void {
  const byName = new Map<string, Node[]>();
  for (const node of nodes.values()) {
    if (!isEntry(node)) {
      const { name } = node.source.declaration;
      byName.set(name, [...(byName.get(name) ?? []), node]);
    }
  }
  const shared = [...byName.values()].filter((group) => group.length > 1);
  for (const group of shared) {
    for (const node of group) {
      const others = group.filter((other) => other !== node);
      node.findings.push({
        kind: "same-name",
        message: `Shares its name with ${others.map((other) => other.file.path).join(", ")}.`,
        related: others.map((other) => other.id),
      });
    }
  }
}

function attachDoctor(
  nodes: Map<string, Node>,
  diagnostics: readonly DoctorDiagnostic[],
): DoctorDiagnostic[] {
  const unattached: DoctorDiagnostic[] = [];
  for (const diagnostic of diagnostics) {
    const owner = [...nodes.values()].find(
      (node) =>
        node.file.path === diagnostic.file &&
        node.source.line <= diagnostic.line &&
        diagnostic.line <= node.source.endLine,
    );
    if (owner === undefined) {
      unattached.push(diagnostic);
    } else {
      owner.findings.push({
        kind: "react-doctor",
        message: `${diagnostic.rule}: ${diagnostic.message}`,
        related: [],
      });
    }
  }
  return unattached;
}

function sorted(values: Iterable<string>): string[] {
  return [...values].sort();
}

function toAudited(node: Node): AuditedComponent {
  return {
    id: node.id,
    name: node.source.declaration.name,
    file: node.file.path,
    line: node.source.line,
    entry: isEntry(node),
    renders: sorted(node.renders),
    libraries: sorted(node.libraries),
    renderedBy: sorted(node.renderedBy),
    storyFiles: sorted(node.storyFiles),
    props: node.source.props,
    elements: node.source.elements,
    depth: node.source.depth,
    findings: node.findings,
  };
}

// Audits the components in the given source files. Pass every file under
// src/ and every story file, so that uses from anywhere count.
function auditComponents(
  sources: readonly SourceText[],
  doctor: DoctorReport,
): ComponentAudit {
  const files = new Map<string, FileModel>();
  for (const source of sources) {
    if (SCRIPT_EXTENSION.test(source.path)) {
      files.set(source.path, modelFile(source));
    }
  }
  const nodes = buildGraph(files);
  const resolver = new Resolver(files);
  for (const node of nodes.values()) {
    findUsage(node);
    findPassThrough(node, (ref) => resolver.resolve(node.file, ref));
    findSize(node);
  }
  findPropChains(nodes);
  findDuplicates(nodes);
  findSameNames(nodes);
  let doctorSummary: ComponentAudit["doctor"];
  if (doctor.ran) {
    doctorSummary = {
      ran: true,
      unattached: attachDoctor(nodes, doctor.diagnostics),
    };
  } else {
    doctorSummary = { ran: false, reason: doctor.reason };
  }
  const components = [...nodes.values()]
    .map(toAudited)
    .sort((a, b) => a.id.localeCompare(b.id));
  return { components, doctor: doctorSummary, limits: AUDIT_LIMITS };
}

export type {
  AuditedComponent,
  AuditFinding,
  ComponentAudit,
  DoctorDiagnostic,
  DoctorReport,
  FindingKind,
};
export { AUDIT_LIMITS, auditComponents };
