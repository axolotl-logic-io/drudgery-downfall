// "use_case_choose_theme" in use-cases/appearance.md, in Chromium and
// WebKit: how each theme draws focus, read from the computed styles. Focus
// draws no filter, which would make the element a containing block for its
// positioned descendants, so a link card's overlay still covers the whole
// card; the message's field box shows the message's focus with an outline;
// and the theme's glow is one more layer of the focused element's
// box-shadow.
// test/integration/themes/signed-in-pages.browser.test.tsx covers the signed-in pages
// each theme styles.
import type { JSX } from "react";
import { SearchField } from "@/client/shared/ui/search-field.tsx";
import { AddBoxField } from "@/shared/presentation/ui/add-box.tsx";
import {
  FinderLink,
  FinderRow,
} from "@/shared/presentation/ui/finder-results.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import { grimoireIdFixture } from "../../../test/support/id-fixtures.ts";

import { appearanceChoicesFixture } from "../../features/appearance/appearance-choices.fixture.tsx";

const GRIMOIRE_NAME = "Low-poly fox";

const ADD_FIELD_LABEL = "Add a task";

const SEARCH_LABEL = "Find in library";

const FOLIO_HEADING = "People";

const BEFORE_LABEL = "Before";
function finderLinkFocusFixture(): JSX.Element {
  return (
    <>
      {tabStart()}
      <ul>
        <FinderRow compact={true}>
          <FinderLink compact={true} href={`/grimoires/${grimoireIdFixture()}`}>
            {GRIMOIRE_NAME}
          </FinderLink>
        </FinderRow>
      </ul>
    </>
  );
}

function addFieldFocusFixture(): JSX.Element {
  return (
    <>
      {tabStart()}
      <AddBoxField aria-label={ADD_FIELD_LABEL} />
    </>
  );
}

function searchFieldFocusFixture({
  ignoreChange,
}: {
  readonly ignoreChange: () => void;
}): JSX.Element {
  return (
    <>
      {tabStart()}
      <SearchField label={SEARCH_LABEL} value="" onValueChange={ignoreChange} />
    </>
  );
}

function appearanceChoiceFocusFixture(): JSX.Element {
  return (
    <>
      {tabStart()}
      {appearanceChoicesFixture()}
    </>
  );
}

function folioHeadingFocusFixture(): JSX.Element {
  return (
    <>
      {tabStart()}
      <Heading size="folio" tabIndex={-1}>
        {FOLIO_HEADING}
      </Heading>
    </>
  );
}

function tabStart(): JSX.Element {
  return <button type="button">{BEFORE_LABEL}</button>;
}

export {
  ADD_FIELD_LABEL,
  addFieldFocusFixture,
  appearanceChoiceFocusFixture,
  BEFORE_LABEL,
  FOLIO_HEADING,
  finderLinkFocusFixture,
  folioHeadingFocusFixture,
  GRIMOIRE_NAME,
  SEARCH_LABEL,
  searchFieldFocusFixture,
};
