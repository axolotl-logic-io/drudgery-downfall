// The text of the sign-in page, of the page a sign-in link opens, and of
// the email that holds the link.

import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/constants/features/grimoires/grimoires.ts";
import { formatCount } from "@/copy/shared/count.ts";
import { EMAIL_SENDER_COPY, pageTitle, SITE_COPY } from "@/copy/shared/site.ts";

const LINK_LIFETIME = `${formatCount(SIGN_IN_LINK_MINUTES)} minutes`;

const LOGIN_COPY = {
  title: pageTitle("Sign in or sign up"),
  intro:
    "Enter your email address to sign in or sign up. We’ll email you a sign-in link.",
  emailLabel: "Email address",
  send: "Email me a link",
  sending: "Sending…",
  sendFailed: "The link couldn’t be sent. Try again.",
  needsEmail: "Enter your email address, such as name@example.com.",
  checkEmail: `Check your email for a sign-in link. It works for ${LINK_LIFETIME}.`,
  signUpPrompt: "New here?",
  signUpLink: "Sign up",
} as const;

const LINK_PAGE_COPY = {
  title: pageTitle("Continue signing in"),
  intro: `Continue to sign in to ${SITE_COPY.name}`,
  continue: "Continue",
  continueFailed: "You couldn’t be signed in. Try again.",
  signupIntro: "Enter your name to finish creating your account.",
  expired: "This link has expired or no longer works.",
  expiredNext: `A sign-in link works once, for ${LINK_LIFETIME}, and a grimoire invitation link works once, for ${formatCount(INVITATION_LINK_LIFETIME_DAYS)} days. If your invitation is still pending, it’s waiting at the top of the Grimoires page.`,
  signIn: "Sign in",
  openGrimoires: "Open Grimoires",
} as const;

// The email is Vellum's (EMAIL_SENDER_COPY), for signing in and signing
// up alike, so it reads right to someone new and to someone coming back.
const LOGIN_EMAIL_COPY = {
  subject: `Your sign-in link for ${SITE_COPY.name}`,
  greeting: "Greetings and well met, adventurer!",
  intro: "We have opened the gates!",
  linkText: `Continue to ${SITE_COPY.name}`,
  expiry: `Hurry before they close again in ${LINK_LIFETIME}.`,
  signOff: "Safe paths,",
  signature: EMAIL_SENDER_COPY.name,
} as const;

export { LINK_PAGE_COPY, LOGIN_COPY, LOGIN_EMAIL_COPY };
