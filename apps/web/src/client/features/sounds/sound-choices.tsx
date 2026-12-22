"use client";

import type { ChangeEvent, JSX } from "react";
import { useSoundChoices } from "@/client/hooks/use-sound-choices.ts";
import { chooseSound } from "@/client/shared/sound-effects.ts";
import { SOUND_KINDS } from "@/shared/domain/sounds/sound-kinds.ts";
import { SOUNDS_COPY } from "@/shared/presentation/copy/sounds.ts";
import { SettingChoice } from "@/shared/presentation/ui/setting-choice.tsx";

function chooseSoundOf(event: ChangeEvent<HTMLInputElement>): void {
  chooseSound(event.currentTarget.name, event.currentTarget.checked);
}

// A switch for each kind of sound, applied at once and remembered in this
// browser. The Settings section's heading names them, so their legend is
// for screen readers alone.
function SoundChoices(): JSX.Element {
  const choices = useSoundChoices();
  return (
    <fieldset className="flex max-w-md flex-col gap-2 border-0 p-0">
      <legend className="sr-only">{SOUNDS_COPY.heading}</legend>
      {SOUND_KINDS.map((kind) => (
        <SettingChoice
          checked={choices[kind]}
          hint={SOUNDS_COPY.hints[kind]}
          key={kind}
          kind="switch"
          label={SOUNDS_COPY.kinds[kind]}
          name={kind}
          onChange={chooseSoundOf}
        />
      ))}
    </fieldset>
  );
}

export { SoundChoices };
