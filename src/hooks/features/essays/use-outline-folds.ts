import { useLayoutEffect, useRef, useState } from "react";
import { foldsShowing } from "@/components/features/essays/outline-view.ts";
import {
  NODE_ID,
  type NodeId,
  type OutlineNode,
} from "@/domain/features/essays/outline.ts";
import {
  createBrowserPreferences,
  parsePreferenceJson,
} from "@/hooks/shared/browser-preferences.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";

const NO_FOLDS: ReadonlySet<string> = new Set<string>();

const preferences = createBrowserPreferences<ReadonlySet<string>>(
  (stored) =>
    new Set(NODE_ID.array().safeParse(parsePreferenceJson(stored)).data ?? []),
);

interface OutlineFolds {
  readonly folds: ReadonlySet<string>;
  readonly toggle: (id: NodeId) => void;
  readonly openTo: (
    nodes: readonly OutlineNode[],
    parentId: NodeId | null,
  ) => void;
}

function useOutlineFolds(key: string): OutlineFolds {
  const isHydrated = useIsHydrated();
  const [chosen, setChosen] = useState<ReadonlySet<string> | undefined>(
    undefined,
  );
  const folds =
    chosen === undefined && isHydrated
      ? preferences.decode(preferences.snapshot(key))
      : (chosen ?? NO_FOLDS);
  const latestRef = useRef(folds);
  useLayoutEffect(() => {
    latestRef.current = folds;
  }, [folds]);

  function keep(next: ReadonlySet<string>): void {
    setChosen(next);
    preferences.write(key, JSON.stringify([...next]));
  }
  function toggle(id: NodeId): void {
    const next = new Set<string>(folds);
    if (!next.delete(id)) {
      next.add(id);
    }
    keep(next);
  }
  function openTo(
    nodes: readonly OutlineNode[],
    parentId: NodeId | null,
  ): void {
    keep(foldsShowing(latestRef.current, nodes, parentId));
  }
  return { folds, toggle, openTo };
}

export { useOutlineFolds };
