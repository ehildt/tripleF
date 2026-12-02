import { type Ref, ref, watch } from 'vue';

interface ApiKeyFormSurface {
  /** Current visible input value, containing either the mask or a new key. */
  draft: Ref<string>;
  /** Whether an API-key save is currently running. */
  isSaving: Ref<boolean>;
  /** Selects the masked input text when the field receives focus. */
  selectAllText: (event: FocusEvent) => void;
  /** Saves a changed key and restores the masked display value. */
  submit: () => Promise<void>;
}

/**
 * Draft state for the provider API key field. The single input displays the
 * server's masked key; focusing it selects the text so typing replaces it,
 * and whenever no new key was entered (empty or unchanged) the masked key
 * is restored. After a successful patch the refreshed masked key is
 * mirrored back into the field. The real key never lingers in the UI.
 */
export function useApiKeyForm(
  save: (apiKey: string) => Promise<boolean>,
  masked: Ref<string>,
): ApiKeyFormSurface {
  const draft = ref('');
  const isSaving = ref(false);

  watch(
    masked,
    (maskedKey) => {
      draft.value = maskedKey;
    },
    { immediate: true },
  );

  /** Select the masked text so typing replaces it without a manual clear. */
  function selectAllText(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  async function submit(): Promise<void> {
    const apiKey = draft.value.trim();
    if (isSaving.value) return;
    // No new key entered (empty or the untouched mask) — restore display.
    if (!apiKey || apiKey === masked.value) {
      draft.value = masked.value;
      return;
    }
    isSaving.value = true;
    await save(apiKey);
    isSaving.value = false;
    // The mask is often unchanged, so its watcher may not fire. Always
    // restore it explicitly; the real key must never linger in the input.
    draft.value = masked.value;
  }

  return { draft, isSaving, selectAllText, submit };
}
