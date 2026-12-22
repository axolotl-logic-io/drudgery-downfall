// Stored data for the phone checks (phone-pages-test-kit.tsx), shaped as the
// stores return it: what each page shows beyond page-fixtures.ts's
// quests.

import type { SignInLink } from "@/server/db/features/accounts/sign-in-link-reads.ts";

// A sign-in link that works, for a signed-up account, so continuing needs
// no name.
const SIGN_IN_LINK: SignInLink = { needsName: false };

export { SIGN_IN_LINK };
