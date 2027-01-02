// What Bombadil does on the site, and what must always be true there. Bombadil
// compiles this file itself, so it can't import the site's code.

import { always, eventually, now } from "@antithesishq/bombadil";
import { isAction } from "@antithesishq/bombadil/actions";
import { actions, extract, weighted } from "@antithesishq/bombadil/browser";
import { defaultActions } from "@antithesishq/bombadil/browser/defaults";

export * from "@antithesishq/bombadil/browser/defaults/properties";

// Nothing can sign in again during a run, so the rest of it would see only the
// pages for people who are signed out.
const signedInActions: typeof defaultActions = defaultActions.filter(
  (action) =>
    !(isAction(action, "Click") && action.Click.fingerprint.textContent?.startsWith("Sign out")),
);

const viewport = extract(({ window }) => ({
  width: window.innerWidth,
  height: window.innerHeight,
}));

// The narrowest viewport this site supports.
const MIN_VIEWPORT_WIDTH = 320;

const shrinkToMinWidth = actions(() => {
  const { width, height } = viewport.current;
  return width <= MIN_VIEWPORT_WIDTH
    ? []
    : [{ SetViewport: { width: MIN_VIEWPORT_WIDTH, height } }];
});

// Bombadil picks equally among the generators that this file exports, so export
// only this one. Otherwise, half of the actions would be resizes.
export const siteActions: typeof defaultActions = weighted([
  [50, signedInActions],
  [1, shrinkToMinWidth],
]);

const overflowing = extract(({ document, window }) => {
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) {
    return [];
  }
  return [...document.querySelectorAll("body *")]
    .map((element) => ({
      tag: element.tagName.toLowerCase(),
      classes: element.getAttribute("class") ?? "",
      text: (element.textContent ?? "").trim().slice(0, 60),
      right: Math.round(element.getBoundingClientRect().right + window.scrollX),
    }))
    .filter(({ right }) => right > clientWidth)
    .slice(0, 10);
});

export const noHorizontalScroll = always(() => overflowing.current.length === 0);

// Next.js keeps hidden copies of earlier pages, and their bars can still say
// that they load, so only a bar that shows counts.
const isLoading = extract(({ document }) =>
  [...document.querySelectorAll("[data-trail-band][data-loading]")].some((band) =>
    band.checkVisibility(),
  ),
);

export const loadingEnds = always(
  now(() => isLoading.current).implies(eventually(() => !isLoading.current).within(3, "seconds")),
);
