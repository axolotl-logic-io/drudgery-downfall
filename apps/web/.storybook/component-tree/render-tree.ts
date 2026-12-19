import { z } from "zod";

// Reads the tree of components React rendered inside a DOM element, and
// finds the shapes in it worth a human look. React keeps that tree in its
// private fiber objects, which a DOM node it rendered points to; this module
// is the only place that reads them, and it reads only the fields React's
// own DevTools rely on.

const RENDER_LIMITS = {
  // More of the site's components than this nested on one path.
  nesting: 10,
  // The same object or function passed down through at least this many of
  // the site's components.
  propChain: 3,
} as const;

// React's fiber tags (react-reconciler's ReactWorkTags).
const FUNCTION_COMPONENT = 0;
const CLASS_COMPONENT = 1;
const HOST_ROOT = 3;
const HOST_COMPONENT = 5;
const CONTEXT_PROVIDER = 10;
const FORWARD_REF = 11;
const SIMPLE_MEMO_COMPONENT = 15;
const HOST_HOISTABLE = 26;
const HOST_SINGLETON = 27;
const COMPONENT_TAGS: ReadonlySet<number> = new Set([
  FUNCTION_COMPONENT,
  CLASS_COMPONENT,
  FORWARD_REF,
  SIMPLE_MEMO_COMPONENT,
]);
const HOST_TAGS: ReadonlySet<number> = new Set([
  HOST_COMPONENT,
  HOST_HOISTABLE,
  HOST_SINGLETON,
]);
const FIBER_KEY_PREFIX = "__reactFiber$";
// Props React and the reconciler add, which say nothing about the data.
const IGNORED_PROPS: ReadonlySet<string> = new Set(["children", "key", "ref"]);
const ID_SEPARATOR = "#";
const ANONYMOUS = "Anonymous";
const CONTEXT = "Context";

const FIBER = z.object({
  tag: z.number(),
  type: z.unknown(),
  elementType: z.unknown(),
  child: z.unknown(),
  sibling: z.unknown(),
  return: z.unknown(),
  alternate: z.unknown(),
  memoizedProps: z.unknown(),
  stateNode: z.unknown(),
});
const FIBER_ROOT = z.object({ current: z.unknown() });
const PROPS = z.record(z.string(), z.unknown());

type Fiber = z.infer<typeof FIBER> & { readonly self: object };

type NodeKind = "component" | "library" | "provider";

interface RenderNode {
  readonly key: string;
  readonly name: string;
  // component: one of the site's; library: anyone else's; provider: a
  // context provider.
  readonly kind: NodeKind;
  // The site's id for it (`src/path/file.tsx#Name`), for site components.
  readonly componentId: string | undefined;
  // Whether a site component rendered it (for providers).
  readonly siteOwned: boolean;
  // DOM elements it renders itself, outside the components it renders.
  readonly domElements: number;
  readonly children: readonly RenderNode[];
}

type RenderFindingKind =
  | "deep-nesting"
  | "pass-through"
  | "prop-chain"
  | "repeated-provider";

interface RenderFinding {
  readonly kind: RenderFindingKind;
  readonly message: string;
  readonly nodeKeys: readonly string[];
}

interface RenderTreeReport {
  readonly nodes: readonly RenderNode[];
  readonly findings: readonly RenderFinding[];
  // The site's components in the tree.
  readonly components: number;
  // The most site components nested on one path.
  readonly deepest: number;
}

interface Link {
  readonly key: string;
  readonly name: string;
  readonly prop: string;
}

// What holds along one path from the root: the site components above, the
// contexts provided above, and the chains of values passed down.
interface PathState {
  readonly trail: readonly Link[];
  readonly owner: "site" | "library";
  readonly contexts: ReadonlySet<object>;
  readonly chains: ReadonlyMap<unknown, readonly Link[]>;
}

interface MutableNode {
  readonly key: string;
  readonly name: string;
  readonly kind: NodeKind;
  readonly componentId: string | undefined;
  readonly siteOwned: boolean;
  readonly props: ReadonlyMap<string, unknown>;
  domElements: number;
  children: MutableNode[];
}

interface Collected {
  readonly nodes: MutableNode[];
  domElements: number;
}

function readFiber(value: unknown): Fiber | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const parsed = FIBER.safeParse(value);
  if (!parsed.success) {
    return undefined;
  }
  return { ...parsed.data, self: value };
}

function fiberOf(element: Element): Fiber | undefined {
  for (const [key, value] of Object.entries(element)) {
    if (key.startsWith(FIBER_KEY_PREFIX)) {
      return readFiber(value);
    }
  }
  return undefined;
}

// React keeps two copies of each fiber and a DOM node may point to the
// older; the current one is in the tree its root's `current` heads.
function currentFiber(fiber: Fiber): Fiber {
  let top = fiber;
  for (
    let next = readFiber(top.return);
    next !== undefined;
    next = readFiber(next.return)
  ) {
    top = next;
  }
  if (top.tag !== HOST_ROOT) {
    return fiber;
  }
  const root = FIBER_ROOT.safeParse(top.stateNode);
  if (!root.success || root.data.current === top.self) {
    return fiber;
  }
  return readFiber(fiber.alternate) ?? fiber;
}

function stringProperty(value: object, property: string): string | undefined {
  const found: unknown = new Map(Object.entries(value)).get(property);
  if (typeof found === "string" && found !== "") {
    return found;
  }
  return undefined;
}

function functionName(value: unknown): string | undefined {
  if (typeof value !== "function") {
    return undefined;
  }
  if ("displayName" in value && typeof value.displayName === "string") {
    return value.displayName;
  }
  if (value.name !== "") {
    return value.name;
  }
  return undefined;
}

function componentName(fiber: Fiber): string {
  const { type } = fiber;
  if (fiber.tag === FORWARD_REF && typeof type === "object" && type !== null) {
    let render: unknown;
    if ("render" in type) {
      ({ render } = type);
    }
    return (
      stringProperty(type, "displayName") ?? functionName(render) ?? ANONYMOUS
    );
  }
  return functionName(type) ?? ANONYMOUS;
}

function contextName(context: object): string {
  return stringProperty(context, "displayName") ?? CONTEXT;
}

function propsOf(fiber: Fiber): Map<string, unknown> {
  const parsed = PROPS.safeParse(fiber.memoizedProps);
  if (!parsed.success) {
    return new Map();
  }
  return new Map(
    Object.entries(parsed.data).filter(([name]) => !IGNORED_PROPS.has(name)),
  );
}

// Objects and functions are passed by identity, so one seen unchanged at
// several levels was passed down; React elements are content, not data.
function isTracked(value: unknown): boolean {
  if (typeof value === "function") {
    return true;
  }
  return typeof value === "object" && value !== null && !("$$typeof" in value);
}

function nameFromId(id: string): string {
  return id.slice(id.lastIndexOf(ID_SEPARATOR) + 1);
}

class TreeReader {
  readonly #componentIdOf: (type: unknown) => string | undefined;
  readonly #chains = new Map<unknown, readonly Link[]>();
  readonly #contexts = new Map<object, Link[]>();
  #deepest: readonly Link[] = [];
  #count = 0;
  #components = 0;

  constructor(componentIdOf: (type: unknown) => string | undefined) {
    this.#componentIdOf = componentIdOf;
  }

  read(root: Fiber): RenderTreeReport {
    const start: PathState = {
      trail: [],
      owner: "site",
      contexts: new Set(),
      chains: new Map(),
    };
    const { nodes } = this.#children(root.child, start);
    const findings: RenderFinding[] = [];
    this.#passThroughs(nodes, findings);
    this.#reportChains(findings);
    this.#reportContexts(findings);
    if (this.#deepest.length > RENDER_LIMITS.nesting) {
      findings.push({
        kind: "deep-nesting",
        message: `${this.#deepest.length} of the site's components nest on one path (limit ${RENDER_LIMITS.nesting}): ${this.#deepest.map((link) => link.name).join(" → ")}.`,
        nodeKeys: this.#deepest.map((link) => link.key),
      });
    }
    return {
      nodes: nodes.map(toRenderNode),
      findings,
      components: this.#components,
      deepest: this.#deepest.length,
    };
  }

  #children(first: unknown, path: PathState): Collected {
    const collected: Collected = { nodes: [], domElements: 0 };
    for (
      let fiber = readFiber(first);
      fiber !== undefined;
      fiber = readFiber(fiber.sibling)
    ) {
      const visited = this.#visit(fiber, path);
      collected.nodes.push(...visited.nodes);
      collected.domElements += visited.domElements;
    }
    return collected;
  }

  #visit(fiber: Fiber, path: PathState): Collected {
    if (COMPONENT_TAGS.has(fiber.tag)) {
      return { nodes: [this.#component(fiber, path)], domElements: 0 };
    }
    if (
      fiber.tag === CONTEXT_PROVIDER &&
      typeof fiber.type === "object" &&
      fiber.type !== null
    ) {
      return {
        nodes: [this.#provider(fiber, fiber.type, path)],
        domElements: 0,
      };
    }
    const inner = this.#children(fiber.child, path);
    if (HOST_TAGS.has(fiber.tag)) {
      inner.domElements += 1;
    }
    return inner;
  }

  #key(): string {
    this.#count += 1;
    return `n${this.#count}`;
  }

  #component(fiber: Fiber, path: PathState): MutableNode {
    const componentId =
      this.#componentIdOf(fiber.elementType) ?? this.#componentIdOf(fiber.type);
    const key = this.#key();
    const props = propsOf(fiber);
    let name = componentName(fiber);
    let kind: NodeKind = "library";
    let next: PathState = { ...path, owner: "library" };
    if (componentId !== undefined) {
      name = nameFromId(componentId);
      kind = "component";
      next = this.#enterSiteComponent(key, name, props, path);
    }
    const inner = this.#children(fiber.child, next);
    return {
      key,
      name,
      kind,
      componentId,
      siteOwned: path.owner === "site",
      props,
      domElements: inner.domElements,
      children: inner.nodes,
    };
  }

  #enterSiteComponent(
    key: string,
    name: string,
    props: ReadonlyMap<string, unknown>,
    path: PathState,
  ): PathState {
    this.#components += 1;
    const trail = [...path.trail, { key, name, prop: "" }];
    if (trail.length > this.#deepest.length) {
      this.#deepest = trail;
    }
    const chains = new Map(path.chains);
    const tracked = [...props].filter(([, value]) => isTracked(value));
    for (const [prop, value] of tracked) {
      const chain = [...(path.chains.get(value) ?? []), { key, name, prop }];
      chains.set(value, chain);
      if (chain.length > (this.#chains.get(value)?.length ?? 0)) {
        this.#chains.set(value, chain);
      }
    }
    return { trail, owner: "site", contexts: path.contexts, chains };
  }

  #provider(fiber: Fiber, context: object, path: PathState): MutableNode {
    const key = this.#key();
    const name = contextName(context);
    if (path.owner === "site" && path.contexts.has(context)) {
      const repeats = this.#contexts.get(context) ?? [];
      repeats.push({ key, name, prop: "" });
      this.#contexts.set(context, repeats);
    }
    const contexts = new Set(path.contexts);
    contexts.add(context);
    const inner = this.#children(fiber.child, { ...path, contexts });
    return {
      key,
      name,
      kind: "provider",
      componentId: undefined,
      siteOwned: path.owner === "site",
      props: new Map(),
      domElements: inner.domElements,
      children: inner.nodes,
    };
  }

  // A site component that renders no DOM of its own and only one component,
  // giving it nothing but values it was given.
  #passThroughs(
    nodes: readonly MutableNode[],
    findings: RenderFinding[],
  ): void {
    for (const node of nodes) {
      const [child] = node.children;
      if (
        node.kind === "component" &&
        node.domElements === 0 &&
        node.children.length === 1 &&
        child !== undefined &&
        child.kind !== "provider" &&
        child.props.size > 0
      ) {
        const received = new Set(node.props.values());
        if ([...child.props.values()].every((value) => received.has(value))) {
          findings.push({
            kind: "pass-through",
            message: `${node.name} renders only ${child.name} and passes it nothing but its own props.`,
            nodeKeys: [node.key, child.key],
          });
        }
      }
      this.#passThroughs(node.children, findings);
    }
  }

  #reportChains(findings: RenderFinding[]): void {
    const long = [...this.#chains.values()].filter(
      (chain) => chain.length >= RENDER_LIMITS.propChain,
    );
    for (const chain of long) {
      findings.push({
        kind: "prop-chain",
        message: `One value passes unchanged through ${chain.length} components: ${chain.map((link) => `${link.name}.${link.prop}`).join(" → ")}.`,
        nodeKeys: chain.map((link) => link.key),
      });
    }
  }

  #reportContexts(findings: RenderFinding[]): void {
    for (const repeats of this.#contexts.values()) {
      const [first] = repeats;
      if (first !== undefined) {
        findings.push({
          kind: "repeated-provider",
          message: `${first.name} is provided again inside a tree that already provides it.`,
          nodeKeys: repeats.map((link) => link.key),
        });
      }
    }
  }
}

function toRenderNode(node: MutableNode): RenderNode {
  return {
    key: node.key,
    name: node.name,
    kind: node.kind,
    componentId: node.componentId,
    siteOwned: node.siteOwned,
    domElements: node.domElements,
    children: node.children.map(toRenderNode),
  };
}

// The components React rendered beside `marker`, an element React rendered
// last among its parent's children: everything else that parent renders.
// `componentIdOf` names the site's own components.
function readRenderTree(
  marker: Element,
  componentIdOf: (type: unknown) => string | undefined,
): RenderTreeReport {
  const fiber = fiberOf(marker);
  const parent = readFiber(fiber?.return);
  if (parent === undefined) {
    return { nodes: [], findings: [], components: 0, deepest: 0 };
  }
  return new TreeReader(componentIdOf).read(currentFiber(parent));
}

export type {
  NodeKind,
  RenderFinding,
  RenderFindingKind,
  RenderNode,
  RenderTreeReport,
};
export { RENDER_LIMITS, readRenderTree };
