import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import {
  FolioSection,
  FolioSectionHeading,
} from "@/shared/presentation/ui/folio-section.tsx";
import preview from "../../.storybook/preview.tsx";

const TASKS_HEADING = "folio-tasks";
const NOTES_HEADING = "folio-notes";

const meta = preview.meta({
  title: "Shared UI/Folio",
  component: FolioSection,
  tags: ["autodocs"],
});

export const Sections = meta.story({
  render: () => (
    <div className="flex flex-col gap-4">
      <FolioSection aria-labelledby={TASKS_HEADING}>
        <FolioSectionHeading id={TASKS_HEADING}>Tasks</FolioSectionHeading>
        <p>Tighten the opening argument in section two.</p>
      </FolioSection>
      <FolioDivider />
      <FolioSection aria-labelledby={NOTES_HEADING} container={true}>
        <FolioSectionHeading id={NOTES_HEADING}>Notes</FolioSectionHeading>
        <p>Ask the archivist about the 1890 accession ledger.</p>
      </FolioSection>
    </div>
  ),
});

export const Divider = meta.story({
  render: () => <FolioDivider />,
});
