"use client";

import { useTranslations } from "next-intl";
import type { ChangeEvent, JSX } from "react";
import { SettingChoice } from "@/client/base/setting-choice.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { chooseSound } from "@/client/features/sounds/sound-effects.ts";
import { useSoundChoices } from "@/client/features/sounds/use-sound-choices.ts";
import { SOUND_KINDS } from "@/client/shared/constants/sounds.ts";

function chooseSoundOf(event: ChangeEvent<HTMLInputElement>): void {
  chooseSound(event.currentTarget.name, event.currentTarget.checked);
}

function SoundChoices(): JSX.Element {
  const t = useTranslations();
  const choices = useSoundChoices();
  return (
    <Stack as="fieldset" className="max-w-md" gap={2}>
      <legend className="sr-only">{t("sounds.heading")}</legend>
      {SOUND_KINDS.map((kind) => (
        <SettingChoice
          checked={choices[kind]}
          hint={t(`sounds.hints.${kind}`)}
          key={kind}
          label={t(`sounds.kinds.${kind}`)}
          name={kind}
          onChange={chooseSoundOf}
        />
      ))}
    </Stack>
  );
}

export { SoundChoices };
