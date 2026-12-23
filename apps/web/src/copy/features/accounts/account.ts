import { USER_NAME_MAX_LENGTH } from "@/constants/features/accounts/accounts.ts";
import { formatCount } from "@/copy/shared/count.ts";

// The name form in Profile, the time zone field at sign-up and in Settings,
// and the security forms in Settings.
export const ACCOUNT_COPY = {
  nameLabel: "Name",
  nameHint: "People in grimoires you share see your name in Members.",
  saveName: "Save",
  rename: "Rename",
  cancelRename: "Cancel",
  nameRequired: "Enter your name.",
  nameSaved: "Saved",
  nameProblems: {
    "multi-line": "A name is one line. Take out the line break.",
    "too-long": `A name is at most ${formatCount(USER_NAME_MAX_LENGTH)} characters.`,
    braces: "A name can't hold { or }.",
  },
  timeZoneHeading: "Time zone",
  timeZoneLabel: "Time zone",
  timeZoneHint:
    "Each day starts at midnight here. Daily tasks become unchecked for the new day, weekly tasks on Sunday and monthly tasks on the 1st.",
  saveTimeZone: "Save time zone",
  timeZoneSaved: "Time zone saved",
  timeZoneUnknown: "Choose a time zone from the list.",
  signOut: "Sign out",
  signOutFailed: "You couldn't be signed out. Try again.",
  signOutEverywhere: "Sign out everywhere",
  signOutEverywhereTitle: "Sign out everywhere?",
  signOutEverywhereDescription:
    "This signs you out in every browser and on every device, this one included. Sign-in links and grimoire invitation links already sent stop working. Your invitations stay on the Grimoires page, and you can sign in again with a new link.",
  stay: "Stay signed in",
} as const;
