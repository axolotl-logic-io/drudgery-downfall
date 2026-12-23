"use client";

import type { ChangeEvent, JSX } from "react";
import { SettingChoice } from "@/components/base/setting-choice.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { chooseSound } from "@/components/features/sounds/sound-effects.ts";
import { SOUND_KINDS } from "@/constants/features/sounds/sounds.ts";
import { SOUNDS_COPY } from "@/copy/features/sounds/sounds.ts";
import { useSoundChoices } from "@/hooks/features/sounds/use-sound-choices.ts";

function chooseSoundOf(event: ChangeEvent<HTMLInputElement>): void {
  chooseSound(event.currentTarget.name, event.currentTarget.checked);
}

// A switch for each kind of sound, applied at once and remembered in this
// browser. The Settings section's heading names them, so their legend is
// for screen readers alone.
function SoundChoices(): JSX.Element {
  const choices = useSoundChoices();
  return (
    <Stack as="fieldset" className="max-w-md" gap={2}>
      <legend className="sr-only">{SOUNDS_COPY.heading}</legend>
      {SOUND_KINDS.map((kind) => (
        <SettingChoice
          checked={choices[kind]}
          hint={SOUNDS_COPY.hints[kind]}
          key={kind}
          label={SOUNDS_COPY.kinds[kind]}
          name={kind}
          onChange={chooseSoundOf}
        />
      ))}
    </Stack>
  );
}

export { SoundChoices };
