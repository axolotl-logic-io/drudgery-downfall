import { useCallback, useRef, useState } from "react";

// Sends one save at a time for a form that writes its own draft. Resolves to
// whether it saved, or to undefined when another save is still on its way,
// so a second press can't repeat the first.
type SendOne = (save: () => Promise<boolean>) => Promise<boolean | undefined>;

function useOneSave(): { readonly saving: boolean; readonly sendOne: SendOne } {
  const [saving, setSaving] = useState<boolean>(false);
  // The state changes only once the form has drawn again.
  const savingRef = useRef<boolean>(false);
  const sendOne = useCallback<SendOne>(async (save) => {
    let wasSaved: boolean | undefined;
    if (!savingRef.current) {
      savingRef.current = true;
      setSaving(true);
      wasSaved = await save().finally(() => {
        savingRef.current = false;
        setSaving(false);
      });
    }
    return wasSaved;
  }, []);
  return { saving, sendOne };
}

export { useOneSave };
