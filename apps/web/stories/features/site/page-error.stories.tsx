/** @module-tag feedback-recovery */
import { fn } from "storybook/test";
import { PageError } from "@/client/features/site/page-error.tsx";
import preview from "../../../.storybook/preview.tsx";
import {
  checkDefault,
  checkRecognisedFailure,
} from "../../../test/storybook/features/site/page-error.play.ts";
import {
  ERROR_CASE,
  pageErrorFixture,
  UNRECOGNISED_FAILURE,
} from "./page-error.fixture.tsx";

const meta = preview.meta({
  title: "Features/Site/Page Error",
  component: PageError,
  tags: ["autodocs"],
  render: pageErrorFixture,
  args: {
    error: UNRECOGNISED_FAILURE,
    retry: fn(),
  },
});

export const Default = meta.story({
  play: checkDefault,
});

export const Flush = meta.story({ args: { flush: true } });

export const RecognisedFailure = meta.story({
  args: {
    error: Object.assign(new Error("Example page error"), {
      digest: ERROR_CASE,
    }),
  },
  play: checkRecognisedFailure,
});
