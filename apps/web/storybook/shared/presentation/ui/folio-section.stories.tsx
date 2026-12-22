import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { FolioSection } from "@/shared/presentation/ui/folio-section.tsx";
import { SectionHead } from "@/shared/presentation/ui/section-head.tsx";
import preview from "../../../../.storybook/preview.tsx";

const TASKS_HEADING = "folio-tasks";
const NOTES_HEADING = "folio-notes";

const meta = preview.meta({
  component: FolioSection,
  tags: ["autodocs"],
});

export const Sections = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <FolioSection aria-labelledby={TASKS_HEADING}>
        <SectionHead id={TASKS_HEADING} title="Tasks" />
        <p>Tighten the opening argument in section two.</p>
      </FolioSection>
      <FolioDivider />
      <FolioSection aria-labelledby={NOTES_HEADING}>
        <SectionHead id={NOTES_HEADING} title="Notes" />
        <p>Ask the archivist about the 1890 accession ledger.</p>
      </FolioSection>
    </div>
  ),
});
