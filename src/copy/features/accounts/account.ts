import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { characterLimit, formatCount } from "@/copy/shared/count.ts";
import type { UserNameCheck } from "@/domain/features/accounts/user-name.ts";

const SIGNS_OUT_EVERYWHERE =
  "This signs you out in every browser and on every device, this one included.";

// The name and time zone fields at sign-up and in Settings, and the security
// forms in Settings.
const ACCOUNT_COPY = {
  nameHeading: "Name",
  nameLabel: "Name",
  nameLimit: characterLimit(USER_NAME_MAX),
  nameHint: `People in grimoires you share see your name in Members. ${characterLimit(USER_NAME_MAX)}`,
  saveName: "Save",
  rename: "Rename",
  nameRequired: "Enter your name.",
  nameSaved: "Name saved.",
  nameFailed: "Your name couldn’t be saved. Try again.",
  nameProblems: {
    "multi-line": "A name is one line. Take out the line break.",
    "too-long": `A name is at most ${formatCount(USER_NAME_MAX)} characters.`,
  },
  timeZoneHeading: "Time zone",
  timeZoneLabel: "Time zone",
  timeZoneHint:
    "Each day starts at midnight here. Daily tasks become unchecked for the new day, weekly tasks on Monday and monthly tasks on the 1st.",
  saveTimeZone: "Save time zone",
  timeZoneSaved: "Time zone saved.",
  timeZoneFailed: "Your time zone couldn’t be saved. Try again.",
  timeZoneUnknown: "Choose a time zone from the list.",
  signOut: "Sign out",
  signOutFailed: "You couldn’t be signed out. Try again.",
  signOutEverywhere: "Sign out everywhere",
  signOutEverywhereTitle: "Sign out everywhere?",
  // On the page, which has no dialog without scripts.
  signOutEverywhereHint: SIGNS_OUT_EVERYWHERE,
  signOutEverywhereDescription: `${SIGNS_OUT_EVERYWHERE} Sign-in links and grimoire invitation links already sent stop working. Your invitations stay on the Grimoires page, and you can sign in again with a new link.`,
  // The way out of renaming, and of signing out everywhere.
  cancel: "Cancel",
} as const;

// Why a name can't be saved, in words, or undefined when it can. Settings and
// the page that finishes a sign-up say the same.
function nameProblem(check: UserNameCheck): string | undefined {
  switch (check.kind) {
    case "valid":
      return undefined;
    case "cleared":
      return ACCOUNT_COPY.nameRequired;
    case "refused":
      return ACCOUNT_COPY.nameProblems[check.problem];
    default:
      return check satisfies never;
  }
}

export { ACCOUNT_COPY, nameProblem };
