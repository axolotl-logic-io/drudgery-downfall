// Maps the site's component functions to their audit ids
// (`src/path/file.tsx#Name`), so the render tree can tell the site's own
// components from library ones and name them by file. Storybook's component
// audit plugin registers every component a source file declares.

const COMPONENT_IDS = new WeakMap<object, string>();

function keyOf(value: unknown): object | undefined {
  if (typeof value === "function") {
    return value;
  }
  if (typeof value === "object" && value !== null) {
    return value;
  }
  return undefined;
}

function registerComponent(component: unknown, id: string): void {
  const key = keyOf(component);
  if (key === undefined) {
    return;
  }
  COMPONENT_IDS.set(key, id);
  // React renders the function inside memo(), not the memo() object.
  if ("type" in key) {
    const inner = keyOf(key.type);
    if (inner !== undefined) {
      COMPONENT_IDS.set(inner, id);
    }
  }
}

// The audit id of a component React rendered, or undefined for a library's.
function componentIdOf(type: unknown): string | undefined {
  const key = keyOf(type);
  if (key === undefined) {
    return undefined;
  }
  return COMPONENT_IDS.get(key);
}

export { componentIdOf, registerComponent };
