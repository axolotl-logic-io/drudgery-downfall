import type { JSX } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { PanelRows } from "@/shared/presentation/ui/panel-section.tsx";

function settingsAndCancelButtonsFixture(cancelLabel: string): JSX.Element {
  return (
    <>
      <Button variant="secondary">{cancelLabel}</Button>
      <Button variant="icon" icon="settings" label={SETTINGS_COPY.heading} />
    </>
  );
}

function dismissNotificationButtonFixture(): JSX.Element {
  return (
    <Button
      variant="icon"
      icon="close"
      label={SITE_COPY.closeNotification}
      size="sm"
    />
  );
}

function saveAndCancelButtonsFixture(cancelLabel: string): JSX.Element {
  return (
    <>
      <Button variant="primary">{ESSAY_COPY.save}</Button>
      <PanelRows>
        <Button variant="row">{cancelLabel}</Button>
      </PanelRows>
    </>
  );
}

export {
  dismissNotificationButtonFixture,
  saveAndCancelButtonsFixture,
  settingsAndCancelButtonsFixture,
};
