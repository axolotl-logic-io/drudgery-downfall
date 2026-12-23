import { useCallback, useState } from "react";
import { foldsShowing } from "@/components/features/essays/outline-view.ts";
import {
  NODE_ID,
  type NodeId,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/shared/browser/browser-preferences.ts";

const NO_FOLDS: ReadonlySet<string> = new Set<string>();

const preferences = createBrowserPreferences<ReadonlySet<string>>(
  (stored) =>
    new Set(NODE_ID.array().safeParse(parsePreferenceJson(stored)).data ?? []),
  "silent",
);

interface OutlineFolds {
  readonly folds: ReadonlySet<string>;
  readonly toggle: (id: NodeId) => void;
  // Opens a section and every section around it.
  readonly openTo: (
    nodes: readonly OutlineNode[],
    parentId: NodeId | null,
  ) => void;
}

// The folded sections, which the browser remembers under key. The page keeps
// its own copy, so folding still works in this tab when browser storage is
// unavailable.
function useOutlineFolds(key: string): OutlineFolds {
  const isHydrated = useIsHydrated();
  const [chosen, setChosen] = useState<ReadonlySet<string> | undefined>(
    undefined,
  );
  let folds = chosen ?? NO_FOLDS;
  if (chosen === undefined && isHydrated) {
    folds = preferences.decode(preferences.snapshot(key));
  }

  const keep = useCallback(
    (next: ReadonlySet<string>): void => {
      setChosen(next);
      preferences.write(key, JSON.stringify([...next]));
    },
    [key],
  );
  const toggle = useCallback(
    (id: NodeId): void => {
      const next = new Set<string>(folds);
      if (!next.delete(id)) {
        next.add(id);
      }
      keep(next);
    },
    [folds, keep],
  );
  const openTo = useCallback(
    (nodes: readonly OutlineNode[], parentId: NodeId | null): void => {
      keep(foldsShowing(folds, nodes, parentId));
    },
    [folds, keep],
  );
  return { folds, toggle, openTo };
}

export { useOutlineFolds };
