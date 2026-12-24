// What the lists of phone pages share (phone-pages-test-kit.tsx): the shape
// of an entry, and pages signed in and out.

import type { JSX } from "react";
import {
  SIGNED_IN_USER,
  signInAs,
  signOut,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";

// One page as the phone checks render it.
interface PhonePage {
  readonly name: string;
  // Sets the page's data, signs in or out, and returns its content.
  readonly render: () => Promise<JSX.Element>;
  // The page's path, which the header slot builds its trail band from, for
  // a signed-in page with a place in the site.
  readonly path?: readonly string[];
  readonly section?: string;
  // Opens what the page shows only on request, such as a dialog, once the
  // page has loaded and before the check measures it.
  readonly open?: () => Promise<void>;
}

const LONG_NAME_REPEATS = 40;
const LONG_GRIMOIRE_NAME = "Unbroken".repeat(LONG_NAME_REPEATS);
const NO_PARAMS: Promise<Record<string, never>> = Promise.resolve({});

// A page signed out, as a visitor sees it.
function signedOut(
  content: () => JSX.Element | Promise<JSX.Element>,
): () => Promise<JSX.Element> {
  return async (): Promise<JSX.Element> => {
    signOut();
    return await content();
  };
}

// A signed-in page with its test data.
function signedInPage(
  setUp: () => void,
  content: () => JSX.Element | Promise<JSX.Element>,
): () => Promise<JSX.Element> {
  return async (): Promise<JSX.Element> => {
    signInAs(SIGNED_IN_USER);
    setUp();
    return await content();
  };
}

// Leaves the reads as they are.
function noData(): void {
  // Nothing to set up.
}

export type { PhonePage };
export {
  LONG_GRIMOIRE_NAME,
  LONG_NAME_REPEATS,
  NO_PARAMS,
  noData,
  signedInPage,
  signedOut,
};
