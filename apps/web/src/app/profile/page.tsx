import type { Metadata } from "next";
import type { JSX } from "react";
import { requireUser } from "@/server/auth/current-user.ts";
import { NameForm } from "@/client/features/accounts/name-form.tsx";
import { BestiaryCard } from "@/server/views/fights/bestiary-card.tsx";
import { EventTiles } from "@/server/views/experience/event-tiles.tsx";
import { ExperienceCard } from "@/server/views/experience/experience-card.tsx";
import { WorkspaceContent } from "@/shared/presentation/ui/page-workspace.tsx";
import { readActivityNow } from "@/server/reads/health/health-store.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";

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
