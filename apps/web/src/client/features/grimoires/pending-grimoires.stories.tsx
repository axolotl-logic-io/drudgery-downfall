import { fn } from "storybook/test";
import { PendingGrimoires } from "@/client/features/grimoires/pending-grimoires.tsx";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/shared/contracts/grimoires/membership.ts";
import { GRIMOIRE_ID } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";

const INVITATIONS: readonly PendingGrimoire[] = [
  {
    questId: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000581"),
    name: "Autumn Colloquium",
    status: "active",
    invitedBy: "Ada Lovelace",
    invitedAt: new Date("2026-04-10T11:00:00Z"),
  },
  {
    questId: GRIMOIRE_ID.parse("00000000-0000-4000-8000-000000000582"),
    name: "Archival Reading Group",
    status: "active",
    invitedBy: undefined,
    invitedAt: new Date("2026-04-11T17:15:00Z"),
  },
];

const answerInvitation: AnswerInvitation = fn(() =>
  Promise.resolve({ kind: "done" as const }),
);

const meta = preview.meta({
  title: "Features/Grimoires/Pending Grimoires",
  component: PendingGrimoires,
  parameters: {
    layout: "padded",
  },
  args: {
    answer: answerInvitation,
  },
});

export const MultipleInvitations = meta.story({
  args: {
    quests: INVITATIONS,
  },
});

export const SingleInvitation = meta.story({
  args: {
    quests: INVITATIONS.slice(0, 1),
  },
});
