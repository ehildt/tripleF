import type {
  ObsidianControlState,
  ResolveObsidianControlStateParams,
} from './resolve-obsidian-control-state.helper.types';

/** Red health overrides permission without changing the saved preference. */
export function resolveObsidianControlState(
  params: ResolveObsidianControlStateParams,
): ObsidianControlState {
  const { config, status, loaded, autoSave } = params;
  if (!loaded || !config) return 'hidden';
  const hasIntegration =
    config.enabled || !!config.baseUrl.trim() || !!config.apiKey;
  if (!hasIntegration) return 'hidden';
  if (!config.enabled || !config.baseUrl.trim() || !config.apiKey) {
    return 'grey';
  }
  if (status && status.state !== 'ready') return 'red';
  return autoSave ? 'green' : 'yellow';
}
