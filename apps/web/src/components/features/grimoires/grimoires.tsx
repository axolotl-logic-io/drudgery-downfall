"use client";

import { useRouter } from "next/navigation";
import {
  type JSX,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { prepareGrimoiresLifeAction } from "@/actions/grimoires/grimoire-pin-actions.ts";
import type { GrimoiresProps } from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireSearchResults } from "@/components/features/grimoires/grimoire-search-results.tsx";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { takeLeftGrimoire } from "@/components/features/grimoires/left-grimoire.ts";
import { FormStatus } from "@/components/ui/form-message.tsx";
import { SearchField } from "@/components/ui/search-field.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/grimoire-members.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import { useNotification } from "@/hooks/use-notification.ts";
import { GRIMOIRES_PATH } from "@/shared/constants/routes.ts";

const SEARCH_DELAY_MS = 250;

interface FieldState {
  // The query of the results on the page, and the last one searched for.
  readonly shown: string;
  readonly asked: string;
  readonly draft?: string | undefined;
}

function Grimoires({
  entries,
  needsLife = false,
  pins,
  folios,
  query,
  matches,
}: GrimoiresProps): JSX.Element {
  const router = useRouter();
  const notify = useNotification();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [{ shown, asked, draft }, setField] = useState<FieldState>({
    shown: query,
    asked: query,
  });
  const [lifePreparationFinished, setLifePreparationFinished] =
    useState<boolean>(false);
  const [refreshingLife, startLifePreparation] = useTransition();
  const [, startSearch] = useTransition();
  // A query that this field did not ask for comes from a link, such as the
  // site panel's, and replaces what the field holds.
  if (query !== shown) {
    let kept: string | undefined;
    if (query === asked) {
      kept = draft;
    }
    setField({ shown: query, asked: query, draft: kept });
  }
  const write = useCallback((text: string): void => {
    setField((current) => ({ ...current, draft: text }));
  }, []);
  const value = draft ?? query;
  const search = value.trim();
  const shouldPrepareLife = needsLife === true && !lifePreparationFinished;
  // The action can resolve before Grimoires renders the new Life card.
  const preparingLife = shouldPrepareLife || refreshingLife;
  let settling: "" | undefined;
  if (preparingLife) {
    settling = "";
  }

  useEffect(() => {
    if (shouldPrepareLife) {
      startLifePreparation(async () => {
        try {
          await prepareGrimoiresLifeAction();
        } catch {
          notify(GRIMOIRES_PAGE_COPY.failed, { error: true });
        } finally {
          setLifePreparationFinished(true);
        }
      });
    }
  }, [shouldPrepareLife, notify]);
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
    <Stack gap={6} data-settling={settling}>
      <SearchField
        frame="grimoires"
        label={GRIMOIRES_PAGE_COPY.search}
        shortcut={GRIMOIRES_PAGE_COPY.shortcut}
        inputRef={fieldRef}
        value={value}
        onValueChange={write}
      />
      {search !== "" && query !== search && (
        <FormStatus>{GRIMOIRES_PAGE_COPY.searching}</FormStatus>
      )}
      {search !== "" && query === search && (
        <GrimoireSearchResults
          entries={entries}
          matches={matches}
          query={search}
        />
      )}
      {search === "" && (
        <GrimoiresBrowse
          entries={entries}
          savedPins={pins}
          folios={folios}
          preparingLife={preparingLife}
        />
      )}
    </Stack>
  );
}

export { Grimoires };
