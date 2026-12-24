// The import is relative because the release smoke test runs this file under
// plain Node, which has no alias resolver.
import { pageTitle } from "#src/copy/shared/site.ts";

const SIGNUP_COPY = {
  title: pageTitle("Sign up"),
  intro:
    "Create your account with an emailed link. Enter your email address to get started.",
  signInPrompt: "Already have an account?",
  signInLink: "Sign in",
} as const;

export { SIGNUP_COPY };
