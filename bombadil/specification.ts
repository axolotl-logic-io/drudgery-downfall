// What Bombadil does on the site, and what must always be true there. Bombadil
// compiles this file itself, so it can't import the site's code.
import { isAction } from "@antithesishq/bombadil/actions";
import { defaultActions } from "@antithesishq/bombadil/browser/defaults";

export * from "@antithesishq/bombadil/browser/defaults/properties";

// Nothing can sign in again during a run, so the rest of it would see only the
// pages for people who are signed out.
export const signedInActions: typeof defaultActions = defaultActions.filter(
  (action) =>
    !(isAction(action, "Click") && action.Click.fingerprint.textContent?.startsWith("Sign out")),
);
