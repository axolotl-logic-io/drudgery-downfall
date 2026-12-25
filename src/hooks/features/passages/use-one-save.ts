import { useCallback, useState } from "react";

// Sends the save of a form that writes its own draft. Resolves to whether it
// saved. The form sends nothing while saving is true, so a second press can't
// repeat the first.
type SendOne = (save: () => Promise<boolean>) => Promise<boolean>;

function useOneSave(): { readonly saving: boolean; readonly sendOne: SendOne } {
  const [saving, setSaving] = useState<boolean>(false);
  const sendOne = useCallback<SendOne>(async (save) => {
    setSaving(true);
    return await save().finally(() => {
      setSaving(false);
    });
  }, []);
  return { saving, sendOne };
}

export { useOneSave };
