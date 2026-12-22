import type { Metadata } from "next";
import type { JSX } from "react";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { EventTiles } from "@/components/features/experience/event-tiles.tsx";
import { ExperienceCard } from "@/components/features/experience/experience-card.tsx";
import { BestiaryCard } from "@/components/features/fights/bestiary-card.tsx";
import { WorkspaceContent } from "@/components/ui/page-workspace.tsx";
import { PROFILE_COPY } from "@/copy/profile.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { readActivityNow } from "@/server/reads/health/health-store.ts";

export const metadata: Metadata = { title: PROFILE_COPY.title };

// The user's name, which members see, on a card with their
// circle and experience, followed by their events and Bestiary.
export default async function ProfilePage(): Promise<JSX.Element> {
  const user = await requireUser();
  const { experience, bestiary } = await readActivityNow(user.id);
  return (
    <WorkspaceContent spacing="gap-6">
      <ExperienceCard experience={experience}>
        <NameForm name={user.name} />
      </ExperienceCard>
      <EventTiles experience={experience} />
      <BestiaryCard bestiary={bestiary} />
    </WorkspaceContent>
  );
}
