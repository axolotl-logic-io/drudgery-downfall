import { ContinueForm } from "@/client/features/accounts/continue-form.tsx";
import preview from "../../../../.storybook/preview.tsx";

const TIME_ZONES: readonly string[] = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "UTC",
];

const meta = preview.meta({
  title: "Features/Accounts/Continue Form",
  component: ContinueForm,
  tags: ["autodocs"],
  args: {
    token: "story-verification-token",
    destination: "/library",
    timeZones: TIME_ZONES,
  },
});

export const SignIn = meta.story({
  args: {
    signup: false,
  },
});

export const SignUp = meta.story({
  args: {
    signup: true,
  },
});
