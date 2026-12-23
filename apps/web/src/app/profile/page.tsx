import type { Metadata } from "next";
import type { JSX } from "react";
import { Stack } from "@/components/base/stack.tsx";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { EventTiles } from "@/components/features/experience/event-tiles.tsx";
import { ExperienceCard } from "@/components/features/experience/experience-card.tsx";
import { BestiaryCard } from "@/components/features/fights/bestiary-card.tsx";
import { PROFILE_COPY } from "@/copy/features/accounts/profile.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

export const metadata: Metadata = { title: PROFILE_COPY.title };

// The user's name, which members see, on a card with their
// circle and experience, followed by their events and Bestiary.
export default async function ProfilePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const { experience, bestiary } = await readActivityNow(user.id);
  return (
    <Stack gap={6}>
      <ExperienceCard experience={experience}>
        <NameForm name={user.name} />
      </ExperienceCard>
      <EventTiles experience={experience} />
      <BestiaryCard bestiary={bestiary} />
    </Stack>
  );
}
