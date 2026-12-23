import { fn } from "storybook/test";
import { PendingGrimoires } from "@/components/features/grimoires/pending-grimoires.tsx";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const INVITATIONS: readonly PendingGrimoire[] = [
  {
    grimoireId: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000581"),
    name: "Autumn Colloquium",
    invitedBy: "Ada Lovelace",
    invitedAt: new Date("2026-04-10T11:00:00Z"),
  },
  {
    grimoireId: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000582"),
    name: "Archival Reading Group",
    invitedBy: undefined,
    invitedAt: new Date("2026-04-11T17:15:00Z"),
  },
];

const answerInvitation: AnswerInvitation = fn(() =>
  Promise.resolve({ kind: "saved" as const }),
);

const meta = preview.meta({
  component: PendingGrimoires,
  parameters: {
    layout: "padded",
  },
  args: {
    answerAction: answerInvitation,
  },
});

export const MultipleInvitations = meta.story({
  args: {
    grimoires: INVITATIONS,
  },
});

export const SingleInvitation = meta.story({
  args: {
    grimoires: INVITATIONS.slice(0, 1),
  },
});
