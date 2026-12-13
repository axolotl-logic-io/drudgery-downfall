import { formatCount } from "./count.ts";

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
  nameMultiLine: "A name is one line. Take out the line break.",
  nameTooLong: (maxLength: number): string =>
    `A name is at most ${formatCount(maxLength)} characters.`,
  nameBraces: "A name can't hold { or }.",
  timeZoneHeading: "Time zone",
  timeZoneLabel: "Time zone",
  timeZoneHint:
    "Each day starts at midnight here. Daily enchantments become unchecked for the new day, weekly enchantments on Sunday and monthly enchantments on the 1st.",
  saveTimeZone: "Save time zone",
  timeZoneSaved: "Time zone saved",
  timeZoneUnknown: "Choose a time zone from the list.",
  signOut: "Sign out",
  signOutEverywhere: "Sign out everywhere",
  signOutEverywhereTitle: "Sign out everywhere?",
  signOutEverywhereDescription:
    "This signs you out in every browser and on every device, this one included. Sign-in links and grimoire invitation links already sent stop working. Your invitations stay on Grimoires, and you can sign in again with a new link.",
  stay: "Stay signed in",
} as const;
