import type { JSX } from "react";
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
  return (
    <ul
      className={mergeClasses(
        "m-0 list-disc p-0 [&>li]:marker:text-transparent",
        nested && "ps-5",
      )}
    >
      {nodes.map((node) => (
        <li key={node.key}>
          <label className="relative flex min-h-9 cursor-pointer items-center gap-2 rounded-control px-3 py-1 has-checked:bg-secondary-surface has-checked:font-semibold has-checked:before:absolute has-checked:before:start-1 has-checked:before:size-rule-mark has-checked:before:rotate-45 has-checked:before:bg-header-gold pointer-coarse:min-h-target">
            <input
              className="m-0 grid size-3.5 shrink-0 appearance-none place-items-center rounded-full border border-line bg-field checked:before:size-2 checked:before:rounded-full checked:before:bg-primary forced-colors:appearance-auto forced-colors:checked:before:content-none"
              type="radio"
              name="collectionKey"
              value={node.key}
              defaultChecked={node.key === chosen}
              required={true}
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
