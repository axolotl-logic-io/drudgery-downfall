"use client";

import { type JSX, useCallback } from "react";
import {
  ActionsMenu,
  MenuAction,
  MenuCheck,
  MenuSeparator,
} from "@/components/base/actions-menu.tsx";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { formatCount } from "@/copy/shared/count.ts";

const COPY: typeof ZOTERO_COPY.filters = ZOTERO_COPY.filters;

// The Filter button beside a checkable Zotero List passage's search, with
// how many filters are on, and its menu of them. The filter is that page's
// own: other people in the quest never see it.
function ZoteroFilterMenu({
  hideChecked,
  onChange,
}: {
  readonly hideChecked: boolean;
  readonly onChange: (hideChecked: boolean) => void;
}): JSX.Element {
  const clear = useCallback((): void => {
    onChange(false);
  }, [onChange]);
  const on = Number(hideChecked);
  return (
    <ActionsMenu
      label={COPY.openWith(on)}
      heading={COPY.label}
      trigger={
        <Button
          variant="secondary"
          className="shrink-0"
          data-selected={hideChecked}
          aria-label={COPY.openWith(on)}
          title={COPY.open}
        >
          <Icon name="filter" />
          <span className="@max-zotero-filter:sr-only">{COPY.open}</span>
          {hideChecked === true && (
            <span
              className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-on-primary"
              aria-hidden="true"
            >
              {formatCount(on)}
            </span>
          )}
        </Button>
      }
    >
      <MenuCheck checked={hideChecked} onCheckedChange={onChange}>
        {COPY.hideChecked}
      </MenuCheck>
      <MenuSeparator />
      <MenuAction onSelect={clear} disabled={hideChecked === false}>
        {COPY.clear}
      </MenuAction>
    </ActionsMenu>
  );
}

export { ZoteroFilterMenu };
