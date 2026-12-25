// The text of multi-user grimoires: a grimoire's Members page, the Grimoires
// page's invitation notices, the page an invitation's acceptance link opens,
// and the invitation email.

import {
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
} from "@/constants/features/grimoires/grimoires.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import { formatCount, formatQuantity } from "@/copy/shared/count.ts";
import { EMAIL_SENDER_COPY, SITE_COPY } from "@/copy/shared/site.ts";
import type { GrimoireSharing } from "@/domain/features/grimoires/membership.ts";

const EMAIL_LABEL = "Invite by email";
const INVITE = "Invite";

const GRIMOIRE_MEMBERS_COPY = {
  heading: "Members",
  // The people section's heading, and how many are in the grimoire.
  people: "People",
  peopleCount: (count: number): string =>
    formatQuantity(count, "person", "people"),
  peopleLabel: "People in this grimoire",
  owner: "Owner",
  member: "Member",
  invalidEmail: "Enter an email address.",
  invitationResult: {
    invited: (email: string): string => `Invited ${email} to this grimoire.`,
    unsent: (email: string): string =>
      `Saved the invitation for ${email}, but the email couldn’t be sent. Invite them again to resend it.`,
  },
  invited: "Invited, not accepted yet",
  you: (name: string): string => `${name} (you)`,
  intro:
    "Everyone here shares this grimoire’s passages. Members can do everything the owner can, except create, sync or remove Zotero Lists, or change their settings. No one can remove the owner.",
  inviteLabel: "Invite someone",
  emailLabel: EMAIL_LABEL,
  emailHint:
    "They’ll get an email with a link to join. People without an account get one when you invite them.",
  invite: INVITE,
  // Under the people while the owner is alone in the grimoire.
  alone: `To share this grimoire, write an email address in ${EMAIL_LABEL} above, then select ${INVITE}.`,
  inviting: "Inviting…",
  inGrimoire: (email: string): string =>
    `${email} is already in this grimoire.`,
  limited: `You can send up to ${formatCount(INVITATIONS_PER_HOUR)} invitations an hour, and you’ve reached that. Try again in an hour.`,
  inviteFailed: "The invitation couldn’t be saved. Try again.",
  removed: {
    member: (name: string): string => `Removed ${name} from this grimoire.`,
    invitation: (name: string): string => `Withdrew ${name}’s invitation.`,
  },
  remove: "Remove",
  removeLabel: (name: string): string => `Remove ${name} from this grimoire`,
  removeTitle: (name: string): string => `Remove ${name} from this grimoire?`,
  removeConfirm: (name: string): string =>
    `${name} loses access to this grimoire’s passages. What they wrote stays. Anyone in the grimoire can invite them again.`,
  withdraw: "Withdraw",
  withdrawLabel: (name: string): string => `Withdraw ${name}’s invitation`,
  leave: "Leave grimoire",
  leaveTitle: "Leave this grimoire?",
  leaveConfirm:
    "You’ll lose access to it. What you wrote stays. Someone in the grimoire can invite you again.",
  // When removing someone, withdrawing an invitation or leaving fails.
  removeFailed:
    "The change to the grimoire’s members couldn’t be saved. Try again.",
  // The way out of either question.
  cancel: "Cancel",
  failed:
    "The change to the grimoire’s members couldn’t be made. Reload the page and try again.",
  left: (name: string): string => `You left the grimoire “${name}”.`,
} as const;

// The marker a multi-user grimoire carries wherever grimoires are listed or
// chosen; a private grimoire has none.
const GRIMOIRE_SHARING_COPY = {
  mark: (sharing: GrimoireSharing): string | undefined => {
    switch (sharing.kind) {
      case "private":
        return undefined;
      case "shared":
        return "Shared";
      case "joined":
        return `Shared by ${sharing.owner}`;
      default:
        return sharing satisfies never;
    }
  },
  option: (name: string, sharing: GrimoireSharing): string => {
    switch (sharing.kind) {
      case "private":
        return name;
      case "shared":
        return `${name} (shared)`;
      case "joined":
        return `${name} (shared by ${sharing.owner})`;
      default:
        return sharing satisfies never;
    }
  },
} as const;

const PENDING_COPY = {
  label: "Invitations",
  notice: "Invitation",
  invitedBy: (name: string): string => `${name} invited you to`,
  accept: "Accept",
  acceptLabel: (name: string): string => `Accept the invitation to ${name}`,
  decline: "Decline",
  declineLabel: (name: string): string => `Decline the invitation to ${name}`,
  accepted: (name: string): string =>
    `You joined ${name}. It’s now one of your grimoires.`,
  open: "Open the grimoire",
  declined: (name: string): string => `Declined the invitation to ${name}.`,
  // The answer didn't reach the invitation, which is still there to answer.
  unanswered: "The invitation couldn’t be answered. Try again.",
  // The invitation is gone.
  failed:
    "This invitation is no longer available. It may have been withdrawn or answered elsewhere.",
} as const;

const INVITATION_LINK_COPY = {
  intro: (invitedBy: string, grimoireName: string): string =>
    `${invitedBy} invited you to join the grimoire “${grimoireName}”. Continue to join it in this browser.`,
  needsName: LINK_PAGE_COPY.signupIntro,
  otherAccount: (email: string): string =>
    `This invitation is for ${email}. Continuing signs this browser in to that account.`,
} as const;

const GRIMOIRE_INVITATION_EMAIL_COPY = {
  subject: (grimoireName: string): string =>
    `You’re invited to join the grimoire “${grimoireName}” on ${SITE_COPY.name}`,
  greeting: "Greetings, traveler.",
  intro: ({
    invitedBy,
    owner,
    grimoireName,
  }: {
    readonly invitedBy: string;
    readonly owner: string | undefined;
    readonly grimoireName: string;
  }): string => {
    const grimoire =
      owner === undefined
        ? `the grimoire “${grimoireName}”`
        : `${owner}’s grimoire “${grimoireName}”`;
    return `${invitedBy} invited you to join ${grimoire} on ${SITE_COPY.name}. Everyone in the grimoire shares its passages. Open the link to join:`;
  },
  linkText: "Join the grimoire",
  expiry: `The link works once, for ${formatCount(INVITATION_LINK_LIFETIME_DAYS)} days, on any device. It signs you in and joins only this grimoire.`,
  pending: `Until you join, the grimoire waits at the top of your Grimoires page whenever you sign in to ${SITE_COPY.name}.`,
  notExpected:
    "If you weren’t expecting this, you can set this email aside. An account was set aside for this address so you could join, and it stays unused unless you do.",
  notExpectedMember:
    "If you weren’t expecting this, you can set this email aside. You stay out of the grimoire unless you join.",
  signOff: "Safe travels,",
  signature: EMAIL_SENDER_COPY.name,
} as const;

export {
  GRIMOIRE_INVITATION_EMAIL_COPY,
  GRIMOIRE_MEMBERS_COPY,
  GRIMOIRE_SHARING_COPY,
  INVITATION_LINK_COPY,
  PENDING_COPY,
};
