import {
  COMPLETE_NOTE,
  TIMES_NOTE,
} from "#src/shared/constants/export-file.ts";

const FIELD_MEANINGS = {
  id: "The ID of the feedback.",
  sentAt: "When it was sent.",
  text: "The feedback, as it was written.",
} as const;

const OWN_FEEDBACK_NOTES = {
  about:
    "The feedback that you sent to Drudgery’s Downfall while you were signed in. We keep it for as long as you have an account.",
  times: TIMES_NOTE,
  feedback: "One record for each time you sent feedback.",
  complete: COMPLETE_NOTE,
  leftOut:
    "We left out any feedback that you sent while you were signed out, because nothing links it to you.",
  fields: FIELD_MEANINGS,
} as const;

const EVERYONE_FEEDBACK_NOTES = {
  about:
    "The feedback that every account and every signed-out visitor sent to Drudgery’s Downfall.",
  times: TIMES_NOTE,
  feedback: "One record for each time someone sent feedback.",
  complete: COMPLETE_NOTE,
  fields: {
    userId: "The ID of the account. It is empty when nobody was signed in.",
    isTestAccount: "Whether the account is a test account.",
    ...FIELD_MEANINGS,
  },
} as const;

export { EVERYONE_FEEDBACK_NOTES, OWN_FEEDBACK_NOTES };
