import { type JSX, useId } from "react";
import { ChoiceInput } from "@/components/base/choice-input.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { formatCount } from "@/copy/shared/count.ts";
import type { CollectionNode } from "@/domain/features/zotero/zotero-setup.ts";

// The library's collections as radio buttons, each with how many works it
// holds and each subcollection under its parent.
function CollectionTree({
  nodes,
  chosen,
  nested = false,
}: {
  readonly nested?: boolean;
  readonly nodes: readonly CollectionNode[];
  readonly chosen: string | undefined;
}): JSX.Element {
  const treeId = useId();
  return (
    <ul
      className={mergeClasses(
        "m-0 list-disc p-0 [&>li]:marker:text-transparent",
        nested && "ps-5",
      )}
    >
      {nodes.map((node, index) => (
        <li key={node.key}>
          <label
            htmlFor={`${treeId}-${node.key}`}
            className="relative flex min-h-target cursor-pointer items-center gap-2 rounded-control px-3 py-1 has-checked:bg-secondary-surface has-checked:font-semibold has-checked:before:absolute has-checked:before:inset-s-1 has-checked:before:size-rule-mark has-checked:before:rotate-45 has-checked:before:bg-header-gold"
          >
            <ChoiceInput
              id={`${treeId}-${node.key}`}
              type="radio"
              name="collectionKey"
              value={node.key}
              defaultChecked={node.key === chosen}
              required={true}
              data-step-start={(!nested && index === 0) || undefined}
            />
            <span className="min-w-0 wrap-anywhere">{node.name}</span>
            {node.count !== undefined && (
              <span className="ms-auto shrink-0 text-xs text-muted">
                <span aria-hidden="true">{formatCount(node.count)}</span>
                <span className="sr-only">
                  {ZOTERO_COPY.setup.steps.count(node.count)}
                </span>
              </span>
            )}
          </label>
          {node.children.length > 0 && (
            <CollectionTree
              nodes={node.children}
              chosen={chosen}
              nested={true}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export { CollectionTree };
