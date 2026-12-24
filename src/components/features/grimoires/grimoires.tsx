"use client";

import { useRouter } from "next/navigation";
import {
  type JSX,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { FormStatus } from "@/components/base/form-message.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import { Stack } from "@/components/base/stack.tsx";
import type {
  GrimoiresBrowsing,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireSearchResults } from "@/components/features/grimoires/grimoire-search-results.tsx";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { takeLeftGrimoire } from "@/components/features/grimoires/left-grimoire.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

const SEARCH_DELAY_MS = 250;

interface FieldState {
  // The query of the results on the page, and the last one searched for.
  readonly shown: string;
  readonly asked: string;
  readonly draft?: string | undefined;
}

// The results of the search in the field or, without one, the grimoires.
function GrimoiresContent({
  browsing,
  found,
  query,
  search,
}: GrimoiresProps & {
  readonly search: string;
}): JSX.Element {
  // A search loads its results alone. Keep what the page browsed before it, so
  // clearing the field shows that at once, while the page loads it again.
  const [browsed, setBrowsed] = useState<GrimoiresBrowsing | undefined>(
    browsing,
  );
  if (browsing !== undefined && browsing !== browsed) {
    setBrowsed(browsing);
  }
  let status: string | undefined;
  let isLoading = false;
  let content: ReactNode = null;
  if (search !== "") {
    if (query !== search || found === undefined) {
      status = GRIMOIRES_PAGE_COPY.searching;
      isLoading = true;
    } else if (found.grimoires.length === 0 && found.passages.length === 0) {
      status = GRIMOIRES_PAGE_COPY.noMatches;
    } else {
      content = <GrimoireSearchResults found={found} query={search} />;
    }
  } else if (browsed === undefined) {
    status = GRIMOIRES_PAGE_COPY.loading;
    isLoading = true;
  } else {
    content = (
      <GrimoiresBrowse
        entries={browsed.entries}
        savedPins={browsed.pins}
        folios={browsed.folios}
      />
    );
  }
  // One status stays on the page, so a screen reader hears each change to it.
  return (
    <>
      <FormStatus icon={isLoading ? "more" : "search"}>{status}</FormStatus>
      {content}
    </>
  );
}

function Grimoires({ browsing, found, query }: GrimoiresProps): JSX.Element {
  const router = useRouter();
  const notify = useNotification();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [{ shown, asked, draft }, setField] = useState<FieldState>({
    shown: query,
    asked: query,
  });
  const [, startSearch] = useTransition();
  // A query that this field did not ask for comes from a link, such as the
  // site panel's, and replaces what the field holds.
  if (query !== shown) {
    const kept: string | undefined = query === asked ? draft : undefined;
    setField({ shown: query, asked: query, draft: kept });
  }
  function write(text: string): void {
    setField((current) => ({ ...current, draft: text }));
  }
  const value = draft ?? query;
  const search = value.trim();
  useEffect(() => {
    const left = takeLeftGrimoire();
    if (left !== undefined) {
      notify(GRIMOIRE_MEMBERS_COPY.left(left), { focus: true });
    }
  }, [notify]);
  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent): void {
      const { key, metaKey, ctrlKey, altKey, target } = event;
      if (
        key === GRIMOIRES_PAGE_COPY.shortcut &&
        !metaKey &&
        !ctrlKey &&
        !altKey &&
        target instanceof HTMLElement &&
        !target.isContentEditable &&
        !target.matches("input, textarea, select") &&
        target.closest("[role=dialog]") === null
      ) {
        event.preventDefault();
        fieldRef.current?.focus();
      }
    }
    document.addEventListener("keydown", focusSearch);
    return (): void => {
      document.removeEventListener("keydown", focusSearch);
    };
  }, []);
  useEffect((): (() => void) | undefined => {
    if (search === query) {
      return undefined;
    }
    const timer = setTimeout(() => {
      let href: string = GRIMOIRES_PATH;
      if (search !== "") {
        href += `?q=${encodeURIComponent(search)}`;
      }
      setField((current) => ({ ...current, asked: search }));
      startSearch(() => {
        router.replace(href, { scroll: false });
      });
    }, SEARCH_DELAY_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [query, router, search]);
  return (
    <Stack gap={6}>
      <SearchField
        variant="raised"
        label={GRIMOIRES_PAGE_COPY.search}
        shortcut={GRIMOIRES_PAGE_COPY.shortcut}
        inputRef={fieldRef}
        value={value}
        onValueChange={write}
      />
      <GrimoiresContent
        browsing={browsing}
        found={found}
        query={query}
        search={search}
      />
    </Stack>
  );
}

export { Grimoires };
